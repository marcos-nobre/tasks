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
			<span v-if="icon"
				class="energy-task-list__icon"
				:class="`energy-task-list__icon--${iconTone}`"
				aria-hidden="true">
				<component :is="icon" :size="15" />
			</span>
			<RouterLink v-if="item.to"
				class="energy-task-list__summary energy-task-list__summary--link"
				:to="item.to">
				{{ item.summary }}
			</RouterLink>
			<span v-else class="energy-task-list__summary">{{ item.summary }}</span>
			<span v-if="item.meta" class="energy-task-list__meta">{{ item.meta }}</span>
			<span v-if="hasEnergy(item)" class="energy-task-list__energy">{{ energyLabel(item) }}</span>
			<button v-if="canReschedule(item)"
				type="button"
				class="energy-task-list__reschedule"
				:aria-label="rescheduleLabel"
				:data-tooltip="rescheduleLabel"
				@click.stop="$emit('reschedule', item)">
				<CalendarEdit :size="16" aria-hidden="true" />
			</button>
		</li>
	</ul>
	<p v-else class="energy-task-list__empty">
		{{ emptyText }}
	</p>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'

import { formatEnergy } from '../../utils/energy.js'

import CalendarEdit from 'vue-material-design-icons/CalendarEdit.vue'

import { RouterLink } from 'vue-router'

export default {
	name: 'EnergyTaskList',
	components: {
		CalendarEdit,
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
		icon: {
			type: [Object, Function],
			default: null,
		},
		iconTone: {
			type: String,
			default: 'primary',
			validator: (value) => ['primary', 'success', 'warning', 'error', 'info'].includes(value),
		},
	},
	emits: ['reschedule'],
	computed: {
		rescheduleLabel() {
			return t('tasks', 'Change task date')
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
		canReschedule(item) {
			const task = item.task
			if (!task || task.completed) {
				return false
			}
			if (!task.startMoment?.isValid?.() && !task.dueMoment?.isValid?.()) {
				return false
			}
			if (task.calendar?.readOnly) {
				return false
			}
			if (task.calendar?.isSharedWithMe && task.class !== 'PUBLIC') {
				return false
			}
			return true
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
		align-items: center;
		gap: 8px;
		min-width: 0;
		padding: 7px 4px;
		border-bottom: 1px solid var(--energy-card-border, var(--color-border));
		border-radius: 6px;

		&:last-child {
			border-bottom: none;
		}

		&:hover,
		&:focus-within {
			background-color: var(--color-background-hover);
		}
	}

	&__icon {
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		border-radius: 7px;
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
	}

	&__summary {
		flex: 1 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--color-main-text);

		&--link {
			text-decoration: none;

			&:hover,
			&:focus {
				text-decoration: underline;
			}
		}
	}

	&__meta {
		flex: 0 0 auto;
		padding: 1px 8px;
		border-radius: 999px;
		background-color: var(--energy-track, var(--color-background-dark));
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
		font-size: 0.72rem;
		white-space: nowrap;
	}

	&__energy {
		flex: 0 0 auto;
		padding: 2px 8px;
		border-radius: 999px;
		background-color: var(--energy-primary-soft, var(--color-background-dark));
		color: var(--color-main-text);
		font-size: 0.76rem;
		font-weight: 600;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	&__reschedule {
		position: relative;
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		padding: 0;
		border: 1px solid transparent;
		border-radius: 8px;
		background-color: transparent;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
		cursor: pointer;

		&:hover,
		&:focus-visible {
			background-color: var(--energy-primary-soft, var(--color-background-dark));
			border-color: var(--energy-card-border, var(--color-border));
			color: var(--energy-icon-color, var(--color-primary-element));
		}

		&:focus-visible {
			outline: 2px solid var(--color-primary-element);
			outline-offset: 1px;
		}

		&::after {
			content: attr(data-tooltip);
			position: absolute;
			z-index: 4;
			right: 0;
			bottom: calc(100% + 6px);
			padding: 4px 8px;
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
			transform: translateY(4px);
			transition: opacity 0.12s ease, transform 0.12s ease;
		}

		&:hover::after,
		&:focus-visible::after {
			opacity: 1;
			transform: translateY(0);
		}
	}

	&__empty {
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
		margin: 4px 0;
	}
}
</style>
