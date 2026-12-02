package com.example.courtgate.ui.presentation.myBookings

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.twotone.ArrowBack
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.github.pjemmanuel.courtgate.R
import com.example.courtgate.ResultCourt
import com.example.courtgate.domain.models.DomainError
import com.example.courtgate.ui.presentation.core.CourtNavigationBar
import com.example.courtgate.ui.presentation.core.ErrorAction
import com.example.courtgate.ui.presentation.core.CourtTopBar
import com.example.courtgate.ui.presentation.core.ErrorScreen
import com.example.courtgate.ui.presentation.core.FlowSheetState
import com.example.courtgate.ui.presentation.core.canDismiss
import com.example.courtgate.ui.presentation.core.targetOrNull
import com.example.courtgate.ui.presentation.core.LoadingScreen
import com.example.courtgate.ui.presentation.core.NavigationBarOnClick
import com.example.courtgate.ui.presentation.myBookings.components.MyBookingsFlowSheetContent
import com.example.courtgate.ui.presentation.myBookings.components.MyBookingsList
import kotlinx.coroutines.delay

private const val SUCCEEDED_DISMISS_DELAY_MS = 2_000L

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyBookingsScreen(
    viewModel: MyBookingsViewModel = hiltViewModel(),
    onNavigate: (NavigationBarOnClick) -> Unit,
    backToHome: () -> Unit,
    navigateToLogin: () -> Unit,
) {

    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold(
        topBar = {
            CourtTopBar(
                navIcon = {
                    Image(
                        imageVector = Icons.AutoMirrored.TwoTone.ArrowBack,
                        contentDescription = stringResource(R.string.content_description_back)
                    )
                },
            )
        },
        bottomBar = {
            CourtNavigationBar(onNavigate = onNavigate)
        }

    ) { paddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues = paddingValues)
        ) {
            when (val s = state) {
                is ResultCourt.Error -> ErrorScreen(
                    error = s.error,
                    onRetry = viewModel::onRetryLoad,
                    failedAttempts = s.failedAttempts,
                    secondaryAction = if (s.error == DomainError.Auth.SessionExpired) {
                        ErrorAction(R.string.error_action_login, navigateToLogin)
                    } else null
                )
                ResultCourt.Loading -> LoadingScreen()
                is ResultCourt.Success -> {
                    MyBookingsList(
                        modifier = Modifier,
                        courts = s.data.myBookingList,
                        onCourtClick = { viewModel.onBookClicked(it) }
                    )
                }
            }
        }

        //TODO: StateHolder
        val data = (state as? ResultCourt.Success)?.data
        val sheetState = data?.myBookingFlowState

        LaunchedEffect(sheetState) {
            if (sheetState is FlowSheetState.Succeeded) {
                delay(SUCCEEDED_DISMISS_DELAY_MS)
                viewModel.onDismissSheet()
                backToHome()
            }
        }

        val booking = sheetState?.targetOrNull

        if (sheetState != null && booking != null) {
            val modalState = rememberModalBottomSheetState(
                skipPartiallyExpanded = true,
                confirmValueChange = {
                    sheetState.canDismiss
                }
            )

            ModalBottomSheet(
                onDismissRequest = viewModel::onDismissSheet,
                sheetState = modalState
            ) {
                MyBookingsFlowSheetContent(
                    state = sheetState,
                    court = booking,
                    onConfirm = viewModel::onConfirmEditBook,
                    onRetry = viewModel::onRetryEdit,
                    onDismiss = viewModel::onDismissSheet
                )
            }
        }
    }
}