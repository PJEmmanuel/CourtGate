package com.example.courtgate.framework.remote

import com.google.firebase.Timestamp

// Documento de "slots": hueco ocupado, sin datos del usuario. Se lee con BookingDTO
// (userId y startsAt quedan a null).
data class SlotDTO(
    val code: String? = null,
    val date: Timestamp? = null,
    val hour: String? = null,
)
