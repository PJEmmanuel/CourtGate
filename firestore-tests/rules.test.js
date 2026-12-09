// Tests de firestore.rules con el emulador de Firestore. Desde firestore-tests/: npm test
// Reproducen las operaciones que hace FirebaseFirestoreDataSource.
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const ALICE = 'alice';
const BOB = 'bob';
const DAY_MS = 24 * 60 * 60 * 1000;

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-courtgate',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8') },
  });
});

after(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

// Como buildBookingId + toDTO/toSlotDTO de la app: mañana a las 10:00 (UTC)
function newBooking(userId, { code = 'pista_central', daysAhead = 1, hour = '10:00' } = {}) {
  const dayStart = Math.floor(Date.now() / DAY_MS) * DAY_MS + daysAhead * DAY_MS;
  const id = `${code}_${dayStart}_${hour}`;
  const date = Timestamp.fromMillis(dayStart);
  const startsAt = Timestamp.fromMillis(dayStart + 10 * 60 * 60 * 1000);
  return {
    id,
    booking: { code, date, hour, userId, startsAt },
    slot: { code, date, hour },
  };
}

const db = (uid) => (uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore());

// Crea reserva y hueco sin pasar por las reglas
async function seed(b) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const fs = ctx.firestore();
    await setDoc(doc(fs, 'bookings', b.id), b.booking);
    await setDoc(doc(fs, 'slots', b.id), b.slot);
  });
}

// setNewBooking: lee el hueco y escribe reserva y hueco en una transacción
function setNewBooking(fs, b) {
  return runTransaction(fs, async (tx) => {
    const slot = await tx.get(doc(fs, 'slots', b.id));
    if (slot.exists()) throw new Error('SlotAlreadyTaken');
    tx.set(doc(fs, 'bookings', b.id), b.booking);
    tx.set(doc(fs, 'slots', b.id), b.slot);
  });
}

// deleteMyBookings: lee la reserva y, si existe, borra reserva y hueco
function deleteMyBooking(fs, id) {
  return runTransaction(fs, async (tx) => {
    const booking = await tx.get(doc(fs, 'bookings', id));
    if (booking.exists()) {
      tx.delete(doc(fs, 'bookings', id));
      tx.delete(doc(fs, 'slots', id));
    }
  });
}

describe('crear reserva (setNewBooking)', () => {
  test('el usuario reserva un hueco libre', async () => {
    await assertSucceeds(setNewBooking(db(ALICE), newBooking(ALICE)));
  });

  test('otro usuario no puede reservar un hueco ocupado: la transacción ve el hueco', async () => {
    await seed(newBooking(ALICE));
    const fs = db(BOB);
    const snap = await assertSucceeds(getDoc(doc(fs, 'slots', newBooking(BOB).id)));
    if (!snap.exists()) throw new Error('Bob debería ver el hueco ocupado');
  });

  test('ni aunque se salte la comprobación y escriba directamente', async () => {
    await seed(newBooking(ALICE));
    const b = newBooking(BOB);
    const fs = db(BOB);
    const batch = writeBatch(fs);
    batch.set(doc(fs, 'bookings', b.id), b.booking);
    batch.set(doc(fs, 'slots', b.id), b.slot);
    await assertFails(batch.commit());
  });

  test('la reserva sin su hueco no se acepta', async () => {
    const b = newBooking(ALICE);
    await assertFails(setDoc(doc(db(ALICE), 'bookings', b.id), b.booking));
  });

  test('el hueco sin su reserva no se acepta', async () => {
    const b = newBooking(ALICE);
    await assertFails(setDoc(doc(db(ALICE), 'slots', b.id), b.slot));
  });

  test('no se puede reservar a nombre de otro usuario', async () => {
    const b = newBooking(BOB);
    await assertFails(setNewBooking(db(ALICE), b));
  });

  test('sin sesión no se puede reservar', async () => {
    await assertFails(setNewBooking(db(null), newBooking(ALICE)));
  });

  test('el id tiene que coincidir con los datos', async () => {
    const b = newBooking(ALICE);
    const other = newBooking(ALICE, { hour: '11:00' });
    await assertFails(setNewBooking(db(ALICE), { ...b, id: other.id }));
  });

  test('una hora pasada no se puede reservar', async () => {
    await assertFails(setNewBooking(db(ALICE), newBooking(ALICE, { daysAhead: -2 })));
  });

  test('la reserva no admite campos de más', async () => {
    const b = newBooking(ALICE);
    await assertFails(setNewBooking(db(ALICE), { ...b, booking: { ...b.booking, price: 0 } }));
  });

  test('el hueco no admite campos de más (como el userId)', async () => {
    const b = newBooking(ALICE);
    await assertFails(setNewBooking(db(ALICE), { ...b, slot: { ...b.slot, userId: ALICE } }));
  });

  test('el hueco tiene que tener los mismos datos que la reserva', async () => {
    const b = newBooking(ALICE);
    await assertFails(setNewBooking(db(ALICE), { ...b, slot: { ...b.slot, hour: '11:00' } }));
  });

  test('las reservas y los huecos no se modifican', async () => {
    const b = newBooking(ALICE);
    await seed(b);
    await assertFails(updateDoc(doc(db(ALICE), 'bookings', b.id), { hour: '11:00' }));
    await assertFails(updateDoc(doc(db(ALICE), 'slots', b.id), { hour: '11:00' }));
  });
});

describe('leer reservas', () => {
  test('el dueño lee su reserva', async () => {
    const b = newBooking(ALICE);
    await seed(b);
    await assertSucceeds(getDoc(doc(db(ALICE), 'bookings', b.id)));
  });

  test('otro usuario no lee la reserva ajena', async () => {
    const b = newBooking(ALICE);
    await seed(b);
    await assertFails(getDoc(doc(db(BOB), 'bookings', b.id)));
  });

  test('leer una reserva que no existe se permite (cancelación desde otro dispositivo)', async () => {
    await assertSucceeds(getDoc(doc(db(ALICE), 'bookings', newBooking(ALICE).id)));
  });

  test('Mis reservas: consulta por el propio userId', async () => {
    await seed(newBooking(ALICE));
    await seed(newBooking(BOB, { hour: '11:00' }));
    const fs = db(ALICE);
    const snap = await assertSucceeds(
      getDocs(query(
        collection(fs, 'bookings'),
        where('userId', '==', ALICE),
        where('startsAt', '>', Timestamp.now()),
      )),
    );
    if (snap.size !== 1) throw new Error(`esperaba 1 reserva, hay ${snap.size}`);
  });

  test('no se pueden consultar las reservas de otro usuario', async () => {
    await seed(newBooking(ALICE));
    const fs = db(BOB);
    await assertFails(getDocs(query(collection(fs, 'bookings'), where('userId', '==', ALICE))));
  });

  test('no se pueden consultar todas las reservas', async () => {
    await assertFails(getDocs(collection(db(ALICE), 'bookings')));
  });

  test('Find: cualquier usuario con sesión consulta los huecos de 7 días', async () => {
    await seed(newBooking(ALICE));
    const fs = db(BOB);
    const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
    const snap = await assertSucceeds(
      getDocs(query(
        collection(fs, 'slots'),
        where('date', '>=', Timestamp.fromMillis(today)),
        where('date', '<', Timestamp.fromMillis(today + 7 * DAY_MS)),
      )),
    );
    if (snap.size !== 1) throw new Error(`esperaba 1 hueco, hay ${snap.size}`);
    if ('userId' in snap.docs[0].data()) throw new Error('el hueco no debe llevar userId');
  });

  test('sin sesión no se leen los huecos', async () => {
    await assertFails(getDocs(collection(db(null), 'slots')));
  });
});

describe('cancelar (deleteMyBookings)', () => {
  test('el dueño cancela: reserva y hueco juntos', async () => {
    const b = newBooking(ALICE);
    await seed(b);
    await assertSucceeds(deleteMyBooking(db(ALICE), b.id));
  });

  test('cancelar una reserva que ya no existe no falla', async () => {
    await assertSucceeds(deleteMyBooking(db(ALICE), newBooking(ALICE).id));
  });

  test('otro usuario no puede cancelar', async () => {
    const b = newBooking(ALICE);
    await seed(b);
    const fs = db(BOB);
    const batch = writeBatch(fs);
    batch.delete(doc(fs, 'bookings', b.id));
    batch.delete(doc(fs, 'slots', b.id));
    await assertFails(batch.commit());
  });

  test('no se borra la reserva sin su hueco', async () => {
    const b = newBooking(ALICE);
    await seed(b);
    await assertFails(deleteDoc(doc(db(ALICE), 'bookings', b.id)));
  });

  test('no se borra el hueco sin su reserva', async () => {
    const b = newBooking(ALICE);
    await seed(b);
    await assertFails(deleteDoc(doc(db(ALICE), 'slots', b.id)));
  });
});

describe('borrar cuenta (deleteAllUserBookings)', () => {
  test('consulta sus reservas y las borra con sus huecos, también las pasadas', async () => {
    await seed(newBooking(ALICE));
    await seed(newBooking(ALICE, { hour: '12:00' }));
    await seed(newBooking(ALICE, { daysAhead: -3 }));
    await seed(newBooking(BOB, { hour: '11:00' }));

    const fs = db(ALICE);
    const snap = await assertSucceeds(
      getDocs(query(collection(fs, 'bookings'), where('userId', '==', ALICE))),
    );
    if (snap.size !== 3) throw new Error(`esperaba 3 reservas, hay ${snap.size}`);

    await assertSucceeds(runTransaction(fs, async (tx) => {
      snap.docs.forEach((d) => {
        tx.delete(doc(fs, 'bookings', d.id));
        tx.delete(doc(fs, 'slots', d.id));
      });
    }));

    // La reserva de Bob sigue ahí
    await env.withSecurityRulesDisabled(async (ctx) => {
      const left = await getDocs(collection(ctx.firestore(), 'slots'));
      if (left.size !== 1) throw new Error(`esperaba 1 hueco restante, hay ${left.size}`);
    });
  });
});

describe('catálogo', () => {
  test('pistas y horarios: lectura con sesión, sin escritura', async () => {
    await assertSucceeds(getDocs(collection(db(ALICE), 'courts')));
    await assertSucceeds(getDoc(doc(db(ALICE), 'settings', 'schedules')));
    await assertFails(getDocs(collection(db(null), 'courts')));
    await assertFails(setDoc(doc(db(ALICE), 'courts', 'x'), { name: 'x' }));
    await assertFails(setDoc(doc(db(ALICE), 'settings', 'schedules'), { default_hours: [] }));
  });
});
