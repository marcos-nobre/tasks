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
	<div class="energy-bar-chart"
		:class="{
			'energy-bar-chart--compact': compact,
			'energy-bar-chart--selection': hasSelection,
		}">
		<ul class="energy-bar-chart__columns" :aria-label="compact ? undefined : ariaLabel">
			<li v-for="item in items"
				:key="item.key"
				class="energy-bar-chart__column"
				:class="{ 'energy-bar-chart__column--selected': isSelected(item) }"
				:tabindex="compact ? undefined : 0"
				:aria-label="compact ? undefined : columnLabel(item)">
				<span v-if="!compact" class="energy-bar-chart__value">{{ item.valueLabel }}</span>
				<div class="energy-bar-chart__track">
					<div class="energy-bar-chart__bar"
						:class="barClass(item)"
						:style="{ height: barPercent(item.value) + '%' }" />
					<div v-if="limitPercent !== null && !compact"
						class="energy-bar-chart__limit"
						:style="{ bottom: limitPercent + '%' }"
						aria-hidden="true" />
				</div>
				<span v-if="!compact" class="energy-bar-chart__label">{{ item.label }}</span>
				<span v-if="!compact" class="energy-bar-chart__tooltip" aria-hidden="true">{{ tooltipLabel(item) }}</span>
			</li>
		</ul>
		<p v-if="limitLabel && !compact" class="energy-bar-chart__limit-label">
			{{ limitLabel }}
		</p>
	</div>
</template>

<script>
export default {
	name: 'EnergyBarChart',
	props: {
		items: {
			type: Array,
			default: () => [],
		},
		limit: {
			type: Number,
			default: null,
		},
		limitLabel: {
			type: String,
			default: '',
		},
		ariaLabel: {
			type: String,
			default: '',
		},
		selectedKey: {
			type: String,
			default: '',
		},
		compact: {
			type: Boolean,
			default: false,
		},
	},
	computed: {
		scale() {
			const values = this.items.map(item => Number(item.value) || 0)
			return Math.max(1, ...values, Number(this.limit) || 0)
		},
		limitPercent() {
			if (!Number.isFinite(this.limit) || this.limit <= 0) {
				return null
			}
			return Math.min(100, Math.max(0, this.limit / this.scale * 100))
		},
		hasSelection() {
			if (!this.selectedKey) {
				return false
			}
			return this.items.some(item => String(item.key) === String(this.selectedKey))
		},
	},
	methods: {
		isSelected(item) {
			return this.hasSelection && String(item.key) === String(this.selectedKey)
		},
		columnLabel(item) {
			return item.tooltip || this.tooltipLabel(item)
		},
		tooltipLabel(item) {
			return `${item.label}: ${item.valueLabel}`
		},
		barPercent(value) {
			const numeric = Number(value) || 0
			if (numeric <= 0) {
				return 0
			}
			return Math.min(100, Math.max(0, numeric / this.scale * 100))
		},
		barClass(item) {
			const value = Number(item.value) || 0
			if (item.unavailable) {
				return 'energy-bar-chart__bar--unavailable'
			}
			if (value <= 0) {
				return 'energy-bar-chart__bar--empty'
			}
			if (item.tone === 'over' || (Number.isFinite(this.limit) && this.limit > 0 && value > this.limit)) {
				return 'energy-bar-chart__bar--over'
			}
			if (item.tone === 'in-band') {
				return 'energy-bar-chart__bar--in-band'
			}
			return ''
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-bar-chart {
	display: flex;
	flex-direction: column;
	flex: 1 1 auto;
	width: 100%;
	min-height: 0;

	&__columns {
		flex: 1 1 auto;
		display: flex;
		align-items: stretch;
		gap: 10px;
		min-height: 148px;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	&__column {
		position: relative;
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		min-width: 0;
		min-height: 0;
		outline: none;

		&:focus-visible .energy-bar-chart__track {
			box-shadow: 0 0 0 2px var(--color-primary-element);
		}

		&:hover .energy-bar-chart__tooltip,
		&:focus-visible .energy-bar-chart__tooltip {
			opacity: 1;
			transform: translate(-50%, 0);
		}

		&--selected .energy-bar-chart__track {
			box-shadow: 0 0 0 2px var(--color-primary-element);
		}

		&--selected .energy-bar-chart__label {
			padding: 1px 6px;
			border-radius: 999px;
			background-color: var(--energy-primary-soft, var(--color-background-dark));
			color: var(--color-main-text);
			font-weight: 600;
		}
	}

	&--selection .energy-bar-chart__column:not(.energy-bar-chart__column--selected) .energy-bar-chart__bar {
		opacity: 0.65;
	}

	&__value {
		flex: 0 0 auto;
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	&__track {
		position: relative;
		flex: 1 1 auto;
		width: 100%;
		min-height: 72px;
		display: flex;
		align-items: flex-end;
		background-color: var(--energy-track, var(--color-background-dark));
		border-radius: 8px;
		overflow: hidden;
	}

	&__bar {
		width: 100%;
		background-color: var(--color-primary-element);
		background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0));
		border-radius: 6px 6px 0 0;

		&--in-band {
			background-color: var(--color-success);
			background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.25), rgba(255, 255, 255, 0));
		}

		&--over {
			background-color: var(--color-error);
			background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0));
		}

		&--empty {
			background-color: transparent;
			background-image: none;
		}

		&--unavailable {
			background-color: var(--color-background-darker, var(--color-background-dark));
			background-image: repeating-linear-gradient(
				135deg,
				transparent,
				transparent 4px,
				var(--color-border) 4px,
				var(--color-border) 6px
			);
		}
	}

	&__limit {
		position: absolute;
		left: 0;
		right: 0;
		border-top: 1px dashed var(--energy-limit-line, var(--color-text-maxcontrast, var(--color-text-lighter)));
		pointer-events: none;
	}

	&__label {
		flex: 0 0 auto;
		font-size: 0.72rem;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
		line-height: 1.15;
		text-align: center;
		white-space: normal;
	}

	&__tooltip {
		position: absolute;
		z-index: 2;
		bottom: calc(100% + 4px);
		left: 50%;
		transform: translate(-50%, 4px);
		padding: 3px 8px;
		border-radius: 6px;
		border: 1px solid var(--energy-card-border, var(--color-border));
		background-color: var(--energy-card-bg, var(--color-main-background));
		color: var(--color-main-text);
		font-size: 0.72rem;
		font-weight: 600;
		white-space: nowrap;
		box-shadow: 0 1px 4px var(--color-box-shadow, rgba(0, 0, 0, 0.25));
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.12s ease, transform 0.12s ease;
	}

	&__limit-label {
		flex: 0 0 auto;
		margin: 8px 0 0 0;
		font-size: 0.75rem;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
	}

	&--compact {
		flex: 0 0 auto;

		.energy-bar-chart__columns {
			flex: 0 0 auto;
			align-items: flex-end;
			gap: 3px;
			min-height: 0;
		}

		.energy-bar-chart__column {
			gap: 0;
			height: auto;
		}

		.energy-bar-chart__track {
			flex: 0 0 auto;
			height: 40px;
			min-height: 0;
			background-color: transparent;
			border-radius: 4px;
		}

		.energy-bar-chart__bar {
			border-radius: 2px;
			background-image: none;
		}
	}
}
</style>
