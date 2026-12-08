package dev.lelonio.square.ui.onboarding

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.adamglin.PhosphorIcons
import com.adamglin.phosphoricons.Regular
import com.adamglin.phosphoricons.regular.ArrowLeft
import dev.Akhil.comfort.R
import dev.lelonio.square.ui.glass.pressable
import dev.lelonio.square.ui.theme.Ink
import dev.lelonio.square.ui.theme.InkDim
import kotlinx.coroutines.delay

/**
 * "How to Sign In to Comfort": the tutorial the settings offer.
 *
 * It is a walkthrough rather than a recording, and that is a privacy decision
 * before it is a design one. The reference recording that prompted it showed a
 * real device, a real city, a real Google account and the digits of a live
 * two-step verification code; embedding it would have published all four to
 * every install. So nothing here is filmed: the seven screens are drawn, the
 * account in them is `you@example.com`, and no password or code appears
 * anywhere. What the recording was good for — the order of the steps, and
 * which screen the user is on when — is kept exactly.
 *
 * The "video" is driven by a clock, not by a file: [elapsedMs] runs while
 * [playing], the current step is its quotient and the picture fades between
 * them, so play, pause, seek, replay and captions all work and nothing streams.
 */
@Composable
fun SignInTutorialScreen(onDone: () -> Unit) {
    var elapsedMs by remember { mutableLongStateOf(0L) }
    var playing by remember { mutableStateOf(true) }
    var captions by remember { mutableStateOf(true) }
    var helpOpen by remember { mutableStateOf(false) }

    val total = STEPS.size * STEP_MS
    val step = (elapsedMs / STEP_MS).toInt().coerceIn(0, STEPS.lastIndex)
    val within = ((elapsedMs % STEP_MS).toFloat() / STEP_MS).coerceIn(0f, 1f)

    LaunchedEffect(playing) {
        while (playing && elapsedMs < total.toLong()) {
            delay(TICK_MS)
            elapsedMs = (elapsedMs + TICK_MS).coerceAtMost(total.toLong())
        }
        if (elapsedMs >= total.toLong()) playing = false
    }

    SetupScaffold(
        top = {
            RoundButton(PhosphorIcons.Regular.ArrowLeft, stringResource(R.string.close), onDone)
            Spacer(Modifier.weight(1f))
            QuietButton(stringResource(R.string.tutorial_skip), onClick = onDone)
        },
        bottom = {
            Transport(
                playing = playing,
                elapsedMs = elapsedMs,
                total = total,
                captions = captions,
                onPlayPause = {
                    if (elapsedMs >= total.toLong()) elapsedMs = 0L
                    playing = !playing
                },
                onReplay = {
                    elapsedMs = 0L
                    playing = true
                },
                onSeek = {
                    elapsedMs = (it * total).toLong().coerceIn(0L, total.toLong())
                    playing = true
                },
                onCaptions = { captions = !captions },
            )
        },
    ) {
        StepHeader(
            stringResource(R.string.tutorial_title),
            stringResource(R.string.tutorial_overline),
        )
        ProseText(stringResource(R.string.tutorial_intro))

        // The picture: one drawn screen per step, the caption under it while
        // captions are on, and the step it is on in the corner.
        Box(
            Modifier
                .padding(top = 18.dp)
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .setupCard(RoundedCornerShape(22.dp)),
        ) {
            Frame(step = step, within = within)
            if (captions) {
                Box(
                    Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Transparent, Color.Black.copy(alpha = 0.62f)),
                            ),
                        )
                        .padding(start = 14.dp, end = 14.dp, top = 22.dp, bottom = 12.dp),
                ) {
                    Text(
                        stringResource(STEPS[step].caption),
                        style = MaterialTheme.typography.bodyMedium,
                        color = Color.White,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
            Text(
                stringResource(R.string.tutorial_step_of, step + 1, STEPS.size),
                style = MaterialTheme.typography.labelSmall,
                color = InkDim,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(10.dp),
            )
        }

        // The same seven steps as text, so the tutorial is usable without
        // watching it, and each one is a way into the part that explains it.
        StepHeader(stringResource(R.string.tutorial_steps_heading))
        Column(Modifier.padding(top = 12.dp)) {
            STEPS.forEachIndexed { index, entry ->
                StepRow(
                    index = index,
                    entry = entry,
                    current = index == step,
                    onClick = {
                        elapsedMs = index * STEP_MS.toLong()
                        playing = true
                    },
                )
            }
        }

        Note(stringResource(R.string.tutorial_privacy))

        // Help, folded: three answers, for the three places this goes wrong.
        Box(
            Modifier
                .padding(top = 22.dp)
                .fillMaxWidth()
                .setupCard()
                .pressable({ helpOpen = !helpOpen }, pressedScale = 0.99f)
                .padding(horizontal = 18.dp, vertical = 16.dp),
        ) {
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        stringResource(R.string.tutorial_help),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = Ink,
                        modifier = Modifier.weight(1f),
                    )
                    Text(if (helpOpen) "–" else "+", style = MaterialTheme.typography.titleLarge, color = InkDim)
                }
                if (helpOpen) {
                    HelpItem(R.string.tutorial_help_1_q, R.string.tutorial_help_1_a)
                    HelpItem(R.string.tutorial_help_2_q, R.string.tutorial_help_2_a)
                    HelpItem(R.string.tutorial_help_3_q, R.string.tutorial_help_3_a)
                }
            }
        }

        Spacer(Modifier.height(24.dp))
    }
}

/** The clock's controls, and how far through the walkthrough it has got. */
@Composable
private fun androidx.compose.foundation.layout.RowScope.Transport(
    playing: Boolean,
    elapsedMs: Long,
    total: Int,
    captions: Boolean,
    onPlayPause: () -> Unit,
    onReplay: () -> Unit,
    onSeek: (Float) -> Unit,
    onCaptions: () -> Unit,
) {
    val fraction = (elapsedMs.toFloat() / total).coerceIn(0f, 1f)
    val painted by animateFloatAsState(fraction, tween(220), label = "tutorialProgress")
    Row(verticalAlignment = Alignment.CenterVertically) {
        QuietButton(stringResource(if (playing) R.string.tutorial_pause else R.string.tutorial_play), onClick = onPlayPause)
        Slider(
            value = painted,
            onValueChange = onSeek,
            colors = SliderDefaults.colors(
                thumbColor = Ink,
                activeTrackColor = Ink,
                inactiveTrackColor = Ink.copy(alpha = 0.16f),
            ),
            modifier = Modifier
                .weight(1f)
                .padding(horizontal = 6.dp),
        )
        QuietButton(stringResource(R.string.tutorial_replay), onClick = onReplay)
        QuietButton(
            stringResource(R.string.tutorial_captions_short),
            onClick = onCaptions,
            modifier = Modifier.then(
                if (captions) Modifier.background(Ink.copy(alpha = 0.08f), CircleShape) else Modifier,
            ),
        )
    }
}

/** One of the seven steps, lit when it is the one on screen. */
@Composable
private fun StepRow(
    index: Int,
    entry: Step,
    current: Boolean,
    onClick: () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(if (current) Ink.copy(alpha = 0.07f) else Color.Transparent)
            .pressable(onClick, shape = RoundedCornerShape(16.dp))
            .padding(horizontal = 12.dp, vertical = 12.dp),
    ) {
        Box(
            Modifier
                .padding(top = 2.dp)
                .size(24.dp)
                .clip(CircleShape)
                .background(if (current) Ink else Ink.copy(alpha = 0.10f)),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                "${index + 1}",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = if (current) Color.White else InkDim,
            )
        }
        Column(Modifier.padding(start = 12.dp)) {
            Text(
                stringResource(entry.title),
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                color = Ink,
            )
            Text(
                stringResource(entry.body),
                style = MaterialTheme.typography.bodyMedium,
                color = if (current) Prose else InkDim,
                modifier = Modifier.padding(top = 2.dp),
            )
        }
    }
}

@Composable
private fun HelpItem(question: Int, answer: Int) {
    Text(
        stringResource(question),
        style = MaterialTheme.typography.titleSmall,
        fontWeight = FontWeight.SemiBold,
        color = Ink,
        modifier = Modifier.padding(top = 16.dp),
    )
    Text(
        stringResource(answer),
        style = MaterialTheme.typography.bodyMedium,
        color = Prose,
        modifier = Modifier.padding(top = 4.dp),
    )
}

/**
 * The drawn screen for each step.
 *
 * Nothing here is a real sign-in page and nothing is typed into: the frames
 * are the shape of the flow, labelled so that a page shown by Google is not
 * mistaken for one drawn by Comfort.
 */
@Composable
private fun Frame(step: Int, within: Float) {
    // Each frame eases in from just below, so the walkthrough moves even while
    // the clock is paused between one step and the next.
    val lift by animateFloatAsState(1f - (1f - within.coerceAtMost(0.2f) / 0.2f) * 0.06f, tween(240), label = "frameLift")
    Box(
        Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(listOf(Ink.copy(alpha = 0.04f), Ink.copy(alpha = 0.10f))),
            )
            .padding(18.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            Modifier
                .fillMaxWidth()
                .padding(top = 40.dp * (1f - lift)),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            when (step) {
                0 -> {
                    Wordmark()
                    MockButton(stringResource(R.string.tutorial_mock_google))
                    Spacer(Modifier.height(8.dp))
                    MockButton(stringResource(R.string.tutorial_mock_email), filled = false)
                }
                1 -> {
                    Text(
                        stringResource(R.string.tutorial_mock_choose),
                        style = MaterialTheme.typography.titleSmall,
                        color = Ink,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Spacer(Modifier.height(10.dp))
                    AccountRow(stringResource(R.string.tutorial_mock_account))
                    Spacer(Modifier.height(6.dp))
                    AccountRow(stringResource(R.string.tutorial_mock_another), dim = true)
                }
                2 -> {
                    Text(
                        "Google",
                        style = MaterialTheme.typography.headlineSmall,
                        color = Ink,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        stringResource(R.string.tutorial_mock_google_page),
                        style = MaterialTheme.typography.bodySmall,
                        color = InkDim,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                    Spacer(Modifier.height(12.dp))
                    MockField(stringResource(R.string.tutorial_mock_password))
                    Spacer(Modifier.height(10.dp))
                    MockButton(stringResource(R.string.tutorial_mock_next))
                }
                3 -> {
                    Text(
                        stringResource(R.string.tutorial_mock_verify),
                        style = MaterialTheme.typography.titleSmall,
                        color = Ink,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        stringResource(R.string.tutorial_mock_verify_note),
                        style = MaterialTheme.typography.bodySmall,
                        color = InkDim,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                    Spacer(Modifier.height(12.dp))
                    MockButton(stringResource(R.string.tutorial_mock_confirm))
                }
                4 -> {
                    Wordmark()
                    Text(
                        stringResource(R.string.tutorial_mock_return),
                        style = MaterialTheme.typography.bodyMedium,
                        color = Prose,
                        modifier = Modifier.padding(top = 10.dp),
                    )
                }
                5 -> {
                    Wordmark()
                    Spacer(Modifier.height(10.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            Modifier
                                .size(26.dp)
                                .clip(CircleShape)
                                .background(Ink.copy(alpha = 0.18f)),
                        )
                        Text(
                            stringResource(R.string.tutorial_mock_signed_in_as),
                            style = MaterialTheme.typography.bodyMedium,
                            color = Ink,
                            modifier = Modifier.padding(start = 10.dp),
                        )
                    }
                    Text(
                        stringResource(R.string.tutorial_mock_signed_in),
                        style = MaterialTheme.typography.labelMedium,
                        color = InkDim,
                        modifier = Modifier.padding(top = 6.dp),
                    )
                }
                else -> {
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Ink.copy(alpha = 0.07f))
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            stringResource(R.string.tutorial_mock_settings),
                            style = MaterialTheme.typography.bodyMedium,
                            color = Ink,
                            modifier = Modifier.weight(1f),
                        )
                        Text("›", style = MaterialTheme.typography.titleMedium, color = InkDim)
                    }
                    Text(
                        stringResource(R.string.tutorial_mock_account_line),
                        style = MaterialTheme.typography.bodySmall,
                        color = InkDim,
                        modifier = Modifier.padding(top = 10.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun Wordmark() {
    Text(
        stringResource(R.string.app_name),
        style = MaterialTheme.typography.headlineSmall,
        fontWeight = FontWeight.Bold,
        color = Ink,
        letterSpacing = 0.4.sp,
    )
    Text(
        stringResource(R.string.tutorial_mock_tagline),
        style = MaterialTheme.typography.bodySmall,
        color = InkDim,
        modifier = Modifier.padding(top = 2.dp),
    )
    Spacer(Modifier.height(12.dp))
}

/** A button of the drawn flow: a shape, a word, and nothing to tap. */
@Composable
private fun MockButton(text: String, filled: Boolean = true) {
    Box(
        Modifier
            .width(210.dp)
            .height(38.dp)
            .clip(CircleShape)
            .background(if (filled) Ink.copy(alpha = 0.86f) else Ink.copy(alpha = 0.10f)),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text,
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.SemiBold,
            color = if (filled) Color.White else Ink,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun MockField(hint: String) {
    Box(
        Modifier
            .width(210.dp)
            .height(34.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(Ink.copy(alpha = 0.07f))
            .padding(horizontal = 12.dp),
        contentAlignment = Alignment.CenterStart,
    ) {
        Text(hint, style = MaterialTheme.typography.bodySmall, color = InkDim)
    }
}

@Composable
private fun AccountRow(text: String, dim: Boolean = false) {
    Row(
        Modifier
            .width(210.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(Ink.copy(alpha = if (dim) 0.04f else 0.08f))
            .padding(horizontal = 12.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .size(20.dp)
                .clip(CircleShape)
                .background(Ink.copy(alpha = 0.22f)),
        )
        Text(
            text,
            style = MaterialTheme.typography.bodySmall,
            color = if (dim) InkDim else Ink,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(start = 10.dp),
        )
    }
}

/** One step of the walkthrough: its title, what to do, and its caption. */
private class Step(val title: Int, val body: Int, val caption: Int)

private val STEPS = listOf(
    Step(R.string.tutorial_step_1_title, R.string.tutorial_step_1_body, R.string.tutorial_caption_1),
    Step(R.string.tutorial_step_2_title, R.string.tutorial_step_2_body, R.string.tutorial_caption_2),
    Step(R.string.tutorial_step_3_title, R.string.tutorial_step_3_body, R.string.tutorial_caption_3),
    Step(R.string.tutorial_step_4_title, R.string.tutorial_step_4_body, R.string.tutorial_caption_4),
    Step(R.string.tutorial_step_5_title, R.string.tutorial_step_5_body, R.string.tutorial_caption_5),
    Step(R.string.tutorial_step_6_title, R.string.tutorial_step_6_body, R.string.tutorial_caption_6),
    Step(R.string.tutorial_step_7_title, R.string.tutorial_step_7_body, R.string.tutorial_caption_7),
)

/** How long each step is on screen, and how often the clock is read. */
private const val STEP_MS = 5_000
private const val TICK_MS = 80L
