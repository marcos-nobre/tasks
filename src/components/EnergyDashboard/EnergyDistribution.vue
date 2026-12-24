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
	<div class="energy-distribution" :class="`energy-distribution--${type}`">
		<div v-if="type === 'donut'" class="energy-distribution__chart">
			<svg class="energy-distribution__donut"
				viewBox="0 0 120 120"
				role="img"
				:aria-label="ariaLabel">
				<circle class="energy-distribution__ring"
					cx="60"
					cy="60"
					:r="radius"
					pathLength="100" />
				<circle v-for="segment in segments"
					:key="segment.key"
					class="energy-distribution__segment"
					:class="{ 'energy-distribution__segment--active': activeSegment?.key === segment.key }"
					cx="60"
					cy="60"
					:r="radius"
					pathLength="100"
					:stroke-dasharray="segment.dasharray"
					:stroke-dashoffset="segment.dashoffset"
					transform="rotate(-90 60 60)"
					:style="{ '--segment-color': segment.color }"
					@mouseenter="showTooltip(segment, $event)"
					@mousemove="showTooltip(segment, $event)"
					@mouseleave="hideTooltip" />
			</svg>
			<div v-if="centerValue" class="energy-distribution__center">
				<strong class="energy-distribution__center-value">{{ centerValue }}</strong>
				<span v-if="centerLabel" class="energy-distribution__center-label">{{ centerLabel }}</span>
			</div>
		</div>
		<ul class="energy-distribution__legend">
			<li v-for="item in decoratedItems"
				:key="item.key"
				class="energy-distribution__item">
				<template v-if="type === 'donut'">
					<span class="energy-distribution__swatch"
						:style="{ '--segment-color': item.resolvedColor }"
						aria-hidden="true" />
					<span class="energy-distribution__label">{{ item.label }}</span>
					<span class="energy-distribution__percent">{{ item.percentageLabel }}</span>
					<span class="energy-distribution__value">{{ item.valueLabel }}</span>
				</template>
				<template v-else>
					<div class="energy-distribution__bar-head">
						<span class="energy-distribution__label">{{ item.label }}</span>
						<span class="energy-distribution__values">
							<span class="energy-distribution__value">{{ item.valueLabel }}</span>
							<span class="energy-distribution__percent">{{ item.percentageLabel }}</span>
						</span>
					</div>
					<span class="energy-distribution__bar-wrap" aria-hidden="true">
						<span class="energy-distribution__bar"
							:style="{ width: barWidth(item.percentage) + '%', '--segment-color': item.resolvedColor }" />
					</span>
				</template>
			</li>
		</ul>
		<div v-if="activeSegment"
			class="energy-distribution__tooltip"
			aria-hidden="true"
			:style="{ left: tooltipLeft, top: tooltipTop }">
			<strong class="energy-distribution__tooltip-title">{{ activeSegment.label }}</strong>
			<span class="energy-distribution__tooltip-meta">
				{{ activeSegment.percentageLabel }} · {{ activeSegment.valueLabel }}
			</span>
		</div>
	</div>
</template>

<script>
const SERIES_COUNT = 8

export default {
	name: 'EnergyDistribution',
	props: {
		type: {
			type: String,
			default: 'bars',
			validator: (value) => ['bars', 'donut'].includes(value),
		},
		items: {
			type: Array,
			default: () => [],
		},
		ariaLabel: {
			type: String,
			default: '',
		},
		centerValue: {
			type: String,
			default: '',
		},
		centerLabel: {
			type: String,
			default: '',
		},
	},
	data() {
		return {
			activeSegmentKey: null,
			tooltipLeft: '50%',
			tooltipTop: '50%',
		}
	},
	computed: {
		radius() {
			return 42
		},
		activeSegment() {
			if (this.activeSegmentKey === null) {
				return null
			}
			return this.segments.find(segment => segment.key === this.activeSegmentKey) || null
		},
		decoratedItems() {
			return this.items.map((item, index) => ({
				...item,
				resolvedColor: item.color || `var(--energy-series-${(index % SERIES_COUNT) + 1})`,
			}))
		},
		segments() {
			const items = this.decoratedItems.filter(item => (Number(item.percentage) || 0) > 0)
			const gap = items.length > 1 ? 0.8 : 0
			let cumulative = 0
			return items.map(item => {
				const percentage = Math.min(100, Math.max(0, Number(item.percentage) || 0))
				const start = cumulative
				cumulative += percentage
				const visible = Math.round(Math.max(percentage > gap ? 0.1 : percentage, percentage - gap) * 100) / 100
				return {
					key: item.key,
					label: item.label,
					percentageLabel: item.percentageLabel,
					valueLabel: item.valueLabel,
					color: item.resolvedColor,
					dasharray: `${visible} ${Math.round((100 - visible) * 100) / 100}`,
					dashoffset: start === 0 ? 0 : -(Math.round(start * 100) / 100),
				}
			})
		},
	},
	methods: {
		barWidth(percentage) {
			return Math.min(100, Math.max(0, Number(percentage) || 0))
		},
		showTooltip(segment, event) {
			this.activeSegmentKey = segment.key
			const root = this.$el
			const rect = root && typeof root.getBoundingClientRect === 'function'
				? root.getBoundingClientRect()
				: null
			const hasPointer = event
				&& typeof event.clientX === 'number'
				&& typeof event.clientY === 'number'
				&& (event.clientX !== 0 || event.clientY !== 0)
			if (rect && hasPointer) {
				this.tooltipLeft = `${event.clientX - rect.left}px`
				this.tooltipTop = `${event.clientY - rect.top}px`
			} else {
				this.tooltipLeft = '50%'
				this.tooltipTop = '50%'
			}
		},
		hideTooltip() {
			this.activeSegmentKey = null
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-distribution {
	position: relative;

	&--donut {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 20px;
	}

	&__chart {
		position: relative;
		flex: 0 0 auto;
		width: clamp(150px, 16vw, 184px);
		aspect-ratio: 1;
	}

	&__donut {
		display: block;
		width: 100%;
		height: 100%;
	}

	&__ring,
	&__segment {
		fill: none;
		stroke-width: 16;
	}

	&__ring {
		stroke: var(--energy-track, var(--color-background-dark));
	}

	&__segment {
		stroke: var(--segment-color, var(--color-primary-element));
		cursor: pointer;
		transition: stroke-width 0.12s ease;

		&--active {
			stroke-width: 19;
		}
	}

	&__tooltip {
		position: absolute;
		z-index: 3;
		transform: translate(-50%, -130%);
		display: flex;
		flex-direction: column;
		gap: 1px;
		padding: 6px 10px;
		border-radius: 8px;
		border: 1px solid var(--energy-card-border, var(--color-border));
		background-color: var(--energy-card-bg, var(--color-main-background));
		color: var(--color-main-text);
		box-shadow: 0 2px 8px var(--color-box-shadow, rgba(0, 0, 0, 0.25));
		font-size: 0.75rem;
		line-height: 1.25;
		white-space: nowrap;
		pointer-events: none;
	}

	&__tooltip-title {
		font-weight: 600;
	}

	&__tooltip-meta {
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
	}

	&__center {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		width: 56%;
		text-align: center;
		pointer-events: none;
	}

	&__center-value {
		font-size: clamp(1.15rem, 1.8vw, 1.55rem);
		font-weight: 700;
		line-height: 1.05;
		color: var(--color-main-text);
		font-variant-numeric: tabular-nums;
	}

	&__center-label {
		font-size: 0.62rem;
		font-weight: 600;
		line-height: 1.2;
		letter-spacing: 0.02em;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
	}

	&__legend {
		flex: 1 1 220px;
		min-width: 0;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	&__item {
		min-width: 0;

		& + & {
			border-top: 1px solid var(--energy-card-border, var(--color-border));
		}
	}

	&--donut &__item {
		display: grid;
		grid-template-columns: 10px minmax(0, 1fr) auto auto;
		align-items: center;
		gap: 8px;
		padding: 7px 0;
	}

	&--bars &__item {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 7px 0;
	}

	&__swatch {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background-color: var(--segment-color, var(--color-primary-element));
	}

	&__label {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--color-main-text);
	}

	&__percent {
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
		font-size: 0.8rem;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	&__value {
		color: var(--color-main-text);
		font-size: 0.8rem;
		font-weight: 600;
		white-space: nowrap;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	&__bar-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
		min-width: 0;
	}

	&__values {
		flex: 0 0 auto;
		display: flex;
		align-items: baseline;
		gap: 8px;
		white-space: nowrap;
	}

	&__bar-wrap {
		display: block;
		width: 100%;
		height: 10px;
		background-color: var(--energy-track, var(--color-background-dark));
		border-radius: 999px;
		overflow: hidden;
	}

	&__bar {
		display: block;
		height: 100%;
		border-radius: 999px;
		background-color: var(--segment-color, var(--color-primary-element));
		background-image: linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.22));
	}
}

@media (max-width: 600px) {
	.energy-distribution--donut {
		flex-direction: column;
		align-items: stretch;

		.energy-distribution__chart {
			align-self: center;
		}
	}
}

@supports (color: color-mix(in srgb, red 50%, blue)) {
	.energy-distribution__segment {
		stroke: color-mix(in srgb, var(--segment-color) var(--energy-segment-mix, 88%), var(--energy-segment-tint, #000000));
	}

	.energy-distribution__swatch,
	.energy-distribution__bar {
		background-color: color-mix(in srgb, var(--segment-color) var(--energy-segment-mix, 88%), var(--energy-segment-tint, #000000));
	}
}
</style>
