package com.example.courtgate.ui.presentation.home.components

import androidx.compose.ui.res.stringResource
import io.github.pjemmanuel.courtgate.R
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.example.courtgate.ui.presentation.core.CourtTittle

@Composable
fun TitleForm(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.SpaceEvenly
    ) {
        CourtTittle(
            text = stringResource(R.string.home_welcome),
            style = MaterialTheme.typography.headlineLarge
        )
        Spacer(modifier = Modifier.padding(8.dp))
        CourtTittle(
            text = stringResource(R.string.home_club_name),
            style = MaterialTheme.typography.titleMedium
        )
    }
}