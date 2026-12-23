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
	<div class="energy-metric-card" :class="`energy-metric-card--${tone}`">
		<span class="energy-metric-card__label">{{ label }}</span>
		<strong class="energy-metric-card__value">{{ value }}</strong>
		<span v-if="hint" class="energy-metric-card__hint">{{ hint }}</span>
	</div>
</template>

<script>
export default {
	name: 'EnergyMetricCard',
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
	},
}
</script>

<style lang="scss" scoped>
.energy-metric-card {
	display: flex;
	flex-direction: column;
	gap: 2px;
	padding: 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 12px);
	background-color: var(--color-main-background);

	&__label {
		color: var(--color-text-lighter);
		font-size: 0.9em;
	}

	&__value {
		font-size: 1.4em;
		font-variant-numeric: tabular-nums;
	}

	&__hint {
		color: var(--color-text-lighter);
		font-size: 0.85em;
	}

	&--success &__value {
		color: var(--color-success);
	}

	&--warning &__value {
		color: var(--color-warning, var(--color-error));
	}

	&--error &__value {
		color: var(--color-error);
	}
}
</style>
