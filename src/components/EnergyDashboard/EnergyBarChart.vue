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
	<div class="energy-bar-chart">
		<ul class="energy-bar-chart__columns" :aria-label="ariaLabel">
			<li v-for="item in items"
				:key="item.key"
				class="energy-bar-chart__column">
				<span class="energy-bar-chart__value">{{ item.valueLabel }}</span>
				<div class="energy-bar-chart__track">
					<div class="energy-bar-chart__bar"
						:class="barClass(item)"
						:style="{ height: barPercent(item.value) + '%' }" />
					<div v-if="limitPercent !== null"
						class="energy-bar-chart__limit"
						:style="{ bottom: limitPercent + '%' }"
						aria-hidden="true" />
				</div>
				<span class="energy-bar-chart__label">{{ item.label }}</span>
			</li>
		</ul>
		<p v-if="limitLabel" class="energy-bar-chart__limit-label">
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
	},
	methods: {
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
	width: 100%;

	&__columns {
		display: flex;
		align-items: flex-end;
		gap: 8px;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	&__column {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		min-width: 0;
	}

	&__value {
		font-size: 0.8em;
		color: var(--color-text-lighter);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	&__track {
		position: relative;
		width: 100%;
		height: 80px;
		display: flex;
		align-items: flex-end;
		background-color: var(--color-background-dark);
		border-radius: var(--border-radius);
		overflow: hidden;
	}

	&__bar {
		width: 100%;
		background-color: var(--color-primary-element);
		border-radius: var(--border-radius) var(--border-radius) 0 0;

		&--in-band {
			background-color: var(--color-success);
		}

		&--over {
			background-color: var(--color-error);
		}

		&--empty {
			background-color: transparent;
		}

		&--unavailable {
			background-color: var(--color-background-darker);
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
		border-top: 1px dashed var(--color-text-maxcontrast, var(--color-text-lighter));
		pointer-events: none;
	}

	&__label {
		font-size: 0.8em;
		color: var(--color-text-lighter);
		line-height: 1.1;
		text-align: center;
		white-space: normal;
	}

	&__limit-label {
		margin: 6px 0 0 0;
		font-size: 0.85em;
		color: var(--color-text-lighter);
	}
}
</style>
