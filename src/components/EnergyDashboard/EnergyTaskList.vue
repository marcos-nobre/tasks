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
	<ul v-if="items.length" class="energy-task-list">
		<li v-for="item in items"
			:key="item.key"
			class="energy-task-list__item">
			<RouterLink v-if="item.to"
				class="energy-task-list__summary energy-task-list__summary--link"
				:to="item.to">
				{{ item.summary }}
			</RouterLink>
			<span v-else class="energy-task-list__summary">{{ item.summary }}</span>
			<span v-if="item.meta" class="energy-task-list__meta">{{ item.meta }}</span>
			<span v-if="hasEnergy(item)" class="energy-task-list__energy">{{ energyLabel(item) }}</span>
		</li>
	</ul>
	<p v-else class="energy-task-list__empty">
		{{ emptyText }}
	</p>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'

import { formatEnergy } from '../../utils/energy.js'

import { RouterLink } from 'vue-router'

export default {
	name: 'EnergyTaskList',
	components: {
		RouterLink,
	},
	props: {
		items: {
			type: Array,
			default: () => [],
		},
		emptyText: {
			type: String,
			default: '',
		},
	},
	methods: {
		t,
		hasEnergy(item) {
			return item.energy !== null && item.energy !== undefined
		},
		energyLabel(item) {
			return t('tasks', '{energy} points', {
				energy: formatEnergy(item.energy),
			})
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-task-list {
	list-style: none;
	margin: 0;
	padding: 0;

	&__item {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		padding: 6px 0;
		border-bottom: 1px solid var(--color-border);
	}

	&__summary {
		flex: 1 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;

		&--link {
			color: var(--color-main-text);
			text-decoration: none;

			&:hover,
			&:focus {
				text-decoration: underline;
			}
		}
	}

	&__meta,
	&__energy {
		flex: 0 0 auto;
		color: var(--color-text-lighter);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	&__empty {
		color: var(--color-text-lighter);
		margin: 4px 0;
	}
}
</style>
