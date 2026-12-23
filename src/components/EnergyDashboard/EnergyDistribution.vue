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
		<div v-if="type === 'donut'"
			class="energy-distribution__donut"
			:style="{ background: donutBackground }"
			role="img"
			:aria-label="ariaLabel" />
		<ul class="energy-distribution__legend">
			<li v-for="item in decoratedItems"
				:key="item.key"
				class="energy-distribution__item">
				<span v-if="type === 'donut'"
					class="energy-distribution__swatch"
					:style="{ backgroundColor: item.resolvedColor }"
					aria-hidden="true" />
				<span class="energy-distribution__label">{{ item.label }}</span>
				<span v-if="type === 'bars'" class="energy-distribution__bar-wrap" aria-hidden="true">
					<span class="energy-distribution__bar" :style="{ width: barWidth(item.percentage) + '%' }" />
				</span>
				<span class="energy-distribution__value">
					{{ item.valueLabel }} · {{ item.percentageLabel }}
				</span>
			</li>
		</ul>
	</div>
</template>

<script>
const FALLBACK_COLORS = [
	'#4271a6',
	'#0082c9',
	'#00a087',
	'#e08200',
	'#a6599d',
	'#d64545',
	'#7a7a7a',
	'#4a9bd1',
]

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
	},
	computed: {
		decoratedItems() {
			return this.items.map((item, index) => ({
				...item,
				resolvedColor: item.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length],
			}))
		},
		donutBackground() {
			const items = this.decoratedItems.filter(item => (Number(item.percentage) || 0) > 0)
			if (items.length === 0) {
				return 'var(--color-background-dark)'
			}
			let cumulative = 0
			const stops = items.map((item) => {
				const start = cumulative
				cumulative += Number(item.percentage) || 0
				return `${item.resolvedColor} ${start}% ${cumulative}%`
			})
			if (cumulative < 100) {
				stops.push(`var(--color-background-dark) ${cumulative}% 100%`)
			}
			return `conic-gradient(${stops.join(', ')})`
		},
	},
	methods: {
		barWidth(percentage) {
			return Math.min(100, Math.max(0, Number(percentage) || 0))
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-distribution {
	display: flex;
	align-items: center;
	gap: 16px;

	&--bars {
		flex-direction: column;
		align-items: stretch;
	}

	&__donut {
		flex: 0 0 auto;
		width: 120px;
		height: 120px;
		border-radius: 50%;
	}

	&__legend {
		flex: 1 1 auto;
		list-style: none;
		margin: 0;
		padding: 0;
		min-width: 0;
	}

	&__item {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 0;
	}

	&__swatch {
		flex: 0 0 auto;
		width: 12px;
		height: 12px;
		border-radius: 3px;
	}

	&__label {
		flex: 1 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	&__bar-wrap {
		flex: 1 1 120px;
		height: 8px;
		background-color: var(--color-background-dark);
		border-radius: 4px;
		overflow: hidden;
	}

	&__bar {
		display: block;
		height: 100%;
		background-color: var(--color-primary-element);
		border-radius: 4px;
	}

	&__value {
		flex: 0 0 auto;
		color: var(--color-text-lighter);
		font-size: 0.85em;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
}
</style>
