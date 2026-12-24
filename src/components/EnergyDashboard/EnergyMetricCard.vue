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
	<article class="energy-metric-card"
		:class="[`energy-metric-card--${tone}`, { 'energy-metric-card--compact': compact }]">
		<header class="energy-metric-card__header">
			<span v-if="icon"
				class="energy-metric-card__icon"
				:class="`energy-metric-card__icon--${resolvedIconTone}`"
				aria-hidden="true">
				<component :is="icon" :size="compact ? 16 : 18" />
			</span>
			<span class="energy-metric-card__label">{{ label }}</span>
		</header>
		<div class="energy-metric-card__main">
			<div class="energy-metric-card__figures">
				<strong class="energy-metric-card__value">{{ value }}</strong>
				<span v-if="hint" class="energy-metric-card__hint">{{ hint }}</span>
			</div>
			<div v-if="sparklineItems.length"
				class="energy-metric-card__sparkline"
				aria-hidden="true">
				<EnergyBarChart compact :items="sparklineItems" />
			</div>
		</div>
		<div v-if="hasProgress" class="energy-metric-card__progress">
			<NcProgressBar :value="progressValue"
				:error="progressError"
				:aria-label="progressLabel || undefined"
				size="medium" />
		</div>
	</article>
</template>

<script>
import EnergyBarChart from './EnergyBarChart.vue'

import NcProgressBar from '@nextcloud/vue/components/NcProgressBar'

export default {
	name: 'EnergyMetricCard',
	components: {
		EnergyBarChart,
		NcProgressBar,
	},
	props: {
		label: {
			type: String,
			required: true,
		},
		value: {
			type: String,
			required: true,
		},
		hint: {
			type: String,
			default: '',
		},
		tone: {
			type: String,
			default: 'default',
			validator: (value) => ['default', 'success', 'warning', 'error'].includes(value),
		},
		icon: {
			type: [Object, Function],
			default: null,
		},
		iconTone: {
			type: String,
			default: '',
			validator: (value) => ['', 'primary', 'success', 'warning', 'error', 'info'].includes(value),
		},
		progress: {
			type: Number,
			default: null,
		},
		progressLabel: {
			type: String,
			default: '',
		},
		progressError: {
			type: Boolean,
			default: false,
		},
		sparkline: {
			type: Array,
			default: null,
		},
		compact: {
			type: Boolean,
			default: false,
		},
	},
	computed: {
		resolvedIconTone() {
			if (this.iconTone) {
				return this.iconTone
			}
			return this.tone === 'default' ? 'primary' : this.tone
		},
		hasProgress() {
			return this.progress !== null && this.progress !== undefined && Number.isFinite(Number(this.progress))
		},
		progressValue() {
			if (!this.hasProgress) {
				return 0
			}
			return Math.min(100, Math.max(0, Math.round(Number(this.progress))))
		},
		sparklineTone() {
			if (this.tone === 'success') {
				return 'in-band'
			}
			if (this.tone === 'error') {
				return 'over'
			}
			return 'normal'
		},
		sparklineItems() {
			if (!Array.isArray(this.sparkline) || this.sparkline.length === 0) {
				return []
			}
			return this.sparkline.map((value, index) => ({
				key: String(index),
				value: Math.max(0, Number(value) || 0),
				tone: this.sparklineTone,
			}))
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-metric-card {
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-width: 0;
	padding: 16px;
	background-color: var(--energy-card-bg, var(--color-main-background));
	border: 1px solid var(--energy-card-border, var(--color-border));
	border-radius: var(--energy-card-radius, var(--border-radius-large, 12px));

	&__header {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	&__icon {
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		border-radius: 9px;
		background-color: var(--energy-primary-soft, var(--color-background-dark));
		color: var(--energy-icon-color, var(--color-primary-element));

		&--success {
			background-color: var(--energy-success-soft, var(--color-background-dark));
			color: var(--energy-success-ink, var(--color-success));
		}

		&--warning {
			background-color: var(--energy-warning-soft, var(--color-background-dark));
			color: var(--energy-warning-ink, var(--color-warning));
		}

		&--error {
			background-color: var(--energy-error-soft, var(--color-background-dark));
			color: var(--energy-error-ink, var(--color-error));
		}

		&--info {
			background-color: var(--energy-primary-soft, var(--color-background-dark));
			color: var(--energy-icon-color, var(--color-info, var(--color-primary-element)));
		}
	}

	&__label {
		min-width: 0;
		font-size: 0.72rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		line-height: 1.25;
		text-transform: uppercase;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
		overflow-wrap: anywhere;
	}

	&__main {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 10px;
		min-width: 0;
	}

	&__figures {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	&__value {
		font-size: clamp(1.9rem, 2.4vw, 2.6rem);
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: -0.01em;
		color: var(--color-main-text);
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}

	&__hint {
		font-size: 0.78rem;
		font-weight: 500;
		line-height: 1.3;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
	}

	&__sparkline {
		flex: 0 0 auto;
		display: flex;
		align-items: flex-end;
		width: 84px;
		height: 44px;
	}

	&__progress {
		margin-top: 2px;
	}

	&--success &__value {
		color: var(--energy-success-ink, var(--color-success));
	}

	&--warning &__value {
		color: var(--energy-warning-ink, var(--color-warning));
	}

	&--error &__value {
		color: var(--energy-error-ink, var(--color-error));
	}

	&--compact {
		gap: 4px;
		padding: 10px;

		.energy-metric-card__icon {
			width: 26px;
			height: 26px;
			border-radius: 8px;
		}

		.energy-metric-card__label {
			font-size: 0.66rem;
		}

		.energy-metric-card__value {
			font-size: clamp(1.25rem, 1.7vw, 1.6rem);
			line-height: 1.1;
		}

		.energy-metric-card__hint {
			font-size: 0.72rem;
		}
	}
}
</style>
