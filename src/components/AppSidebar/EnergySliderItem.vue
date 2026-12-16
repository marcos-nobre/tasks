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
	<div v-click-outside="() => setValue()"
		:class="{
			'property__item--clearable': value > 0 && !readOnly,
			'property__item--readonly': readOnly
		}"
		:style="{'color': color}"
		class="property__item">
		<div class="item__content" @click="setEditing(true, $event)">
			<span class="content__icon">
				<slot name="icon" />
			</span>
			<span v-show="!editing" class="content__name">
				{{ propertyString }}
			</span>
			<div v-if="editing" class="content__input">
				<input v-model.number="newValue"
					type="range"
					min="1"
					max="5"
					step="1"
					:aria-label="label"
					:aria-valuetext="`${newValue} / 5`"
					:disabled="readOnly"
					@input="dirty = true">
				<span class="content__value" aria-hidden="true">{{ newValue }}/5</span>
			</div>
		</div>
		<div class="item__actions">
			<NcActions v-show="editing" class="actions__set">
				<NcActionButton @click="setValue()">
					<template #icon>
						<Check :size="20" />
					</template>
					{{ t('tasks', 'Set value') }}
				</NcActionButton>
			</NcActions><NcActions v-show="editing" class="actions__clear">
				<NcActionButton @click="clearValue">
					<template #icon>
						<Delete :size="20" />
					</template>
					{{ t('tasks', 'Delete value') }}
				</NcActionButton>
			</NcActions>
		</div>
	</div>
</template>

<script>
import editableItem from '../../mixins/editableItem.js'

import { translate as t } from '@nextcloud/l10n'

export default {
	name: 'EnergySliderItem',
	mixins: [editableItem],
	props: {
		/**
		 * The current value (0 means unrated, 1-5 is the rating)
		 */
		value: {
			type: Number,
			default: 0,
		},
		color: {
			type: String,
			default: null,
		},
		/**
		 * Accessible label for the range input
		 */
		label: {
			type: String,
			default: '',
		},
	},
	// eslint-disable-next-line vue/custom-event-name-casing
	emits: ['set-value', 'editing'],
	data() {
		return {
			dirty: false,
		}
	},
	methods: {
		t,

		/**
		 * Overrides the mixin to start the range at 1 when the task is unrated.
		 *
		 * @param {boolean} editing If editing is enabled
		 * @param {object} $event The event which triggered the function
		 */
		setEditing(editing, $event) {
			if (this.readOnly) { return }

			if ($event?.target.tagName === 'A') {
				return
			}

			if (!this.editing && editing) {
				this.newValue = this.value >= 1 && this.value <= 5 ? this.value : 1
				this.dirty = false
			}

			this.editing = editing
			// eslint-disable-next-line vue/custom-event-name-casing
			this.$emit('editing', this.editing)

			this.editingEnabled()
		},

		/**
		 * Only emits the value if the user actually changed the range,
		 * so opening and closing the editor does not rate an unrated task.
		 *
		 * @param {object} task The task for which to set the value
		 */
		setValue(task = this.task) {
			if (this.editing && this.dirty) {
				// eslint-disable-next-line vue/custom-event-name-casing
				this.$emit('set-value', { task, value: this.newValue })
			}
			this.dirty = false
			this.setEditing(false)
		},
	},
}
</script>

<style lang="scss" scoped>
.property__item {
	border-bottom: 1px solid var(--color-border);
	padding: 0 6px;
	position: relative;
	margin-bottom: 0;
	width: 100%;
	color: var(--color-text-lighter);
	display: flex;

	& * {
		cursor: pointer;
	}

	.item {
		&__content {
			display: flex;
			line-height: var(--default-clickable-area);
			min-width: 0;
			flex-grow: 1;
			gap: 0 4px;

			.content {
				&__icon {
					display: flex;
					height: var(--default-clickable-area);
					width: var(--default-clickable-area);
					min-width: var(--default-clickable-area);
					justify-content: center;

					.material-design-icon__svg {
						vertical-align: middle;
					}
				}

				&__name {
					flex-grow: 1;
					padding-right: 14px;
					overflow: hidden;
					text-overflow: ellipsis;
					white-space: nowrap;
				}

				&__input {
					display: flex;
					flex-grow: 1;
					align-items: center;
					gap: 8px;
					user-select: none;

					input[type='range'] {
						flex-grow: 1;
						flex-shrink: 1;
						min-width: 100px;
						flex-basis: 100px;
						border: medium none;
						box-shadow: none;
						margin: 0;
						accent-color: var(--color-primary-element);
					}

					.content__value {
						min-width: 30px;
						text-align: right;
						white-space: nowrap;
					}
				}
			}
		}

		&__actions {
			display: flex;
			flex-wrap: nowrap;
		}
	}

	&--readonly * {
		cursor: default;
	}

	&--clearable:hover .actions__clear {
		display: inline-block !important;
	}
}
</style>
