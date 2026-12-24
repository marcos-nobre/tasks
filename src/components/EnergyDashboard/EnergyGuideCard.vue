<!--
Nextcloud - Tasks

This library is free software; you can redistribute it and/or
modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
License as published by the Free Software Foundation; either
version 3 of the License, or any later version.

This library is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU AFFERO GENERAL PUBLIC LICENSE for more details.

You should have received a copy of the GNU Affero General Public
License along with this library. If not, see <http://www.gnu.org/licenses/>.

-->

<template>
	<EnergyWidgetCard :title="t('tasks', 'How energy works')"
		:subtitle="t('tasks', 'Each task gets an effort score from 1 to 5 in duration and complexity. The average of both is the task energy.')"
		:icon="LightningBolt">
		<div class="energy-guide">
			<div class="energy-guide__scales">
				<section class="energy-guide__scale">
					<header class="energy-guide__scale-header">
						<span class="energy-guide__scale-icon" aria-hidden="true">
							<TimerOutline :size="18" />
						</span>
						<div class="energy-guide__scale-heading">
							<h3 class="energy-guide__scale-title">
								{{ t('tasks', 'Duration') }}
							</h3>
							<p class="energy-guide__scale-hint">
								{{ t('tasks', 'How long the task takes') }}
							</p>
						</div>
					</header>
					<ol class="energy-guide__levels">
						<li v-for="level in durationLevels"
							:key="level.value"
							class="energy-guide__level"
							:class="`energy-guide__level--${level.value}`">
							<span class="energy-guide__badge" aria-hidden="true">{{ level.value }}</span>
							<div class="energy-guide__level-body">
								<strong class="energy-guide__level-label">{{ level.label }}</strong>
								<span class="energy-guide__level-examples">{{ level.examples }}</span>
							</div>
						</li>
					</ol>
				</section>

				<section class="energy-guide__scale">
					<header class="energy-guide__scale-header">
						<span class="energy-guide__scale-icon" aria-hidden="true">
							<ScaleBalance :size="18" />
						</span>
						<div class="energy-guide__scale-heading">
							<h3 class="energy-guide__scale-title">
								{{ t('tasks', 'Complexity') }}
							</h3>
							<p class="energy-guide__scale-hint">
								{{ t('tasks', 'How complex the execution is') }}
							</p>
						</div>
					</header>
					<ol class="energy-guide__levels">
						<li v-for="level in complexityLevels"
							:key="level.value"
							class="energy-guide__level"
							:class="`energy-guide__level--${level.value}`">
							<span class="energy-guide__badge" aria-hidden="true">{{ level.value }}</span>
							<div class="energy-guide__level-body">
								<strong class="energy-guide__level-label">{{ level.label }}</strong>
								<span class="energy-guide__level-examples">{{ level.examples }}</span>
							</div>
						</li>
					</ol>
				</section>
			</div>

			<div class="energy-guide__facts">
				<div class="energy-guide__fact">
					<span class="energy-guide__fact-icon" aria-hidden="true">
						<component :is="LightningBolt" :size="18" />
					</span>
					<div class="energy-guide__fact-body">
						<strong class="energy-guide__fact-title">{{ t('tasks', 'Energy score') }}</strong>
						<p class="energy-guide__fact-text">
							{{ t('tasks', 'Energy = (duration + complexity) ÷ 2, from 1 to 5 points per task.') }}
						</p>
					</div>
				</div>
				<div class="energy-guide__fact">
					<span class="energy-guide__fact-icon" aria-hidden="true">
						<Target :size="18" />
					</span>
					<div class="energy-guide__fact-body">
						<strong class="energy-guide__fact-title">{{ t('tasks', 'Daily limit') }}</strong>
						<p class="energy-guide__fact-text">
							{{ t('tasks', 'Default limit: 15 points. Healthy band: 60–100% of the limit (9–15 points with the default limit).') }}
						</p>
					</div>
				</div>
				<div class="energy-guide__fact">
					<span class="energy-guide__fact-icon" aria-hidden="true">
						<CalendarWeek :size="18" />
					</span>
					<div class="energy-guide__fact-body">
						<strong class="energy-guide__fact-title">{{ t('tasks', 'Weekly target') }}</strong>
						<p class="energy-guide__fact-text">
							{{ t('tasks', '80% of the limit over five days (60 points with the default limit).') }}
						</p>
					</div>
				</div>
			</div>

			<p class="energy-guide__note">
				<span class="energy-guide__note-icon" aria-hidden="true">
					<FileTreeOutline :size="16" />
				</span>
				<span>
					<strong>{{ t('tasks', 'Tasks and subtasks') }}:</strong>
					{{ t('tasks', 'A rated parent task represents its whole subtree; an unrated parent counts the sum of its subtasks once.') }}
				</span>
			</p>
		</div>
	</EnergyWidgetCard>
</template>

<script>
import EnergyWidgetCard from './EnergyWidgetCard.vue'

import { translate as t } from '@nextcloud/l10n'

import CalendarWeek from 'vue-material-design-icons/CalendarWeek.vue'
import FileTreeOutline from 'vue-material-design-icons/FileTreeOutline.vue'
import LightningBolt from 'vue-material-design-icons/LightningBoltOutline.vue'
import ScaleBalance from 'vue-material-design-icons/ScaleBalance.vue'
import Target from 'vue-material-design-icons/Target.vue'
import TimerOutline from 'vue-material-design-icons/TimerOutline.vue'

export default {
	name: 'EnergyGuideCard',
	components: {
		EnergyWidgetCard,
		CalendarWeek,
		FileTreeOutline,
		ScaleBalance,
		Target,
		TimerOutline,
	},
	setup() {
		return {
			LightningBolt,
		}
	},
	computed: {
		durationLevels() {
			return [
				{
					value: 1,
					label: t('tasks', 'Up to 15 min'),
					examples: t('tasks', '~10 min · reply to a message, checklist item'),
				},
				{
					value: 2,
					label: t('tasks', '16–30 min'),
					examples: t('tasks', '~22 min · organize files, short email'),
				},
				{
					value: 3,
					label: t('tasks', '31–60 min'),
					examples: t('tasks', '~45 min · write a short text, plan the week'),
				},
				{
					value: 4,
					label: t('tasks', '61–120 min'),
					examples: t('tasks', '~90 min · report, code, in-depth study'),
				},
				{
					value: 5,
					label: t('tasks', 'More than 120 min'),
					examples: t('tasks', '~150–180 min · large project (split into subtasks)'),
				},
			]
		},
		complexityLevels() {
			return [
				{
					value: 1,
					label: t('tasks', 'Routine'),
					examples: t('tasks', 'Light execution, familiar steps'),
				},
				{
					value: 2,
					label: t('tasks', 'Simple'),
					examples: t('tasks', 'Light decisions, low uncertainty'),
				},
				{
					value: 3,
					label: t('tasks', 'Focused'),
					examples: t('tasks', 'Sustained focus and moderate decisions'),
				},
				{
					value: 4,
					label: t('tasks', 'Deep analysis or creation'),
					examples: t('tasks', 'High consequence, needs attention'),
				},
				{
					value: 5,
					label: t('tasks', 'New deep work'),
					examples: t('tasks', 'High uncertainty, novel problem'),
				},
			]
		},
	},
	methods: {
		t,
	},
}
</script>

<style lang="scss" scoped>
.energy-guide {
	display: flex;
	flex-direction: column;
	gap: 16px;

	&__scales {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 16px;

		@media (max-width: 720px) {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	&__scale {
		min-width: 0;
		padding: 14px;
		border: 1px solid var(--energy-card-border, var(--color-border));
		border-radius: 10px;
	}

	&__scale-header {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-bottom: 8px;
	}

	&__scale-icon,
	&__fact-icon {
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 30px;
		height: 30px;
		border-radius: 9px;
		background-color: var(--energy-primary-soft, var(--color-background-dark));
		color: var(--energy-icon-color, var(--color-primary-element));
	}

	&__scale-heading {
		min-width: 0;
	}

	&__scale-title {
		margin: 0;
		font-size: 0.92rem;
		font-weight: 600;
		line-height: 1.25;
		color: var(--color-main-text);
	}

	&__scale-hint {
		margin: 1px 0 0 0;
		font-size: 0.76rem;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
	}

	&__levels {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	&__level {
		--level-color: var(--color-primary-element);
		display: grid;
		grid-template-columns: 26px minmax(0, 1fr);
		align-items: start;
		gap: 8px;
		padding: 6px 0;
		border-top: 1px solid var(--energy-card-border, var(--color-border));

		&:first-child {
			border-top: none;
		}

		&--1 {
			--level-color: var(--energy-series-1, #4271a6);
		}

		&--2 {
			--level-color: var(--energy-series-2, #00a087);
		}

		&--3 {
			--level-color: var(--energy-series-3, #e08200);
		}

		&--4 {
			--level-color: var(--energy-series-4, #a6599d);
		}

		&--5 {
			--level-color: var(--energy-series-5, #d64545);
		}
	}

	&__badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		border-radius: 7px;
		border: 1px solid var(--level-color);
		background-color: var(--energy-primary-soft, var(--color-background-dark));
		color: var(--color-main-text);
		font-size: 0.74rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	&__level-body {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}

	&__level-label {
		font-size: 0.82rem;
		font-weight: 600;
		color: var(--color-main-text);
	}

	&__level-examples {
		font-size: 0.76rem;
		line-height: 1.3;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
	}

	&__facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 12px;
	}

	&__fact {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		min-width: 0;
		padding: 10px;
		border: 1px solid var(--energy-card-border, var(--color-border));
		border-radius: 10px;
	}

	&__fact-icon {
		width: 28px;
		height: 28px;
		border-radius: 8px;
	}

	&__fact-body {
		min-width: 0;
	}

	&__fact-title {
		display: block;
		font-size: 0.82rem;
		font-weight: 600;
		color: var(--color-main-text);
	}

	&__fact-text {
		margin: 2px 0 0 0;
		font-size: 0.76rem;
		line-height: 1.35;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
	}

	&__note {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		margin: 0;
		padding: 10px 12px;
		border-radius: 10px;
		background-color: var(--energy-primary-soft, var(--color-background-dark));
		font-size: 0.78rem;
		line-height: 1.35;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));

		strong {
			color: var(--color-main-text);
		}
	}

	&__note-icon {
		flex: 0 0 auto;
		display: inline-flex;
		margin-top: 2px;
		color: var(--energy-icon-color, var(--color-primary-element));
	}
}

@supports (color: color-mix(in srgb, red 50%, blue)) {
	.energy-guide__badge {
		background-color: color-mix(in srgb, var(--level-color) 18%, var(--energy-card-bg, var(--color-main-background)));
	}
}
</style>
