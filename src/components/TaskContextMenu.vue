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
	<ul v-if="editable"
		ref="menu"
		v-click-outside="close"
		:style="menuStyle"
		class="task-context-menu"
		tabindex="-1"
		@contextmenu.prevent>
		<NcActionButton @click="addSubtask">
			<template #icon>
				<Plus :size="20" />
			</template>
			{{ t('tasks', 'Add subtask') }}
		</NcActionButton>
		<NcActionButton @click="togglePin">
			<template #icon>
				<PinOff v-if="task.pinned" :size="20" />
				<Pin v-else :size="20" />
			</template>
			{{ task.pinned ? t('tasks', 'Unpin') : t('tasks', 'Pin') }}
		</NcActionButton>
		<NcActionButton @click="duplicate">
			<template #icon>
				<ContentDuplicate :size="20" />
			</template>
			{{ t('tasks', 'Duplicate task') }}
		</NcActionButton>
		<NcActionSeparator />
		<NcActionButton @click="remove">
			<template #icon>
				<TrashCanOutline :size="20" />
			</template>
			{{ t('tasks', 'Delete task') }}
		</NcActionButton>
	</ul>
</template>

<script>
import { isTaskBulkEditable } from '../utils/taskBulkActions.js'
import { clampContextMenuPosition } from '../utils/taskContextMenu.js'

import { translate as t } from '@nextcloud/l10n'
import NcActionButton from '@nextcloud/vue/components/NcActionButton'
import NcActionSeparator from '@nextcloud/vue/components/NcActionSeparator'

import ContentDuplicate from 'vue-material-design-icons/ContentDuplicate.vue'
import Pin from 'vue-material-design-icons/Pin.vue'
import PinOff from 'vue-material-design-icons/PinOff.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import TrashCanOutline from 'vue-material-design-icons/TrashCanOutline.vue'

import { vOnClickOutside as ClickOutside } from '@vueuse/components'
import { mapActions } from 'vuex'

export default {
	name: 'TaskContextMenu',
	directives: {
		ClickOutside,
	},
	components: {
		ContentDuplicate,
		NcActionButton,
		NcActionSeparator,
		Pin,
		PinOff,
		Plus,
		TrashCanOutline,
	},
	props: {
		/**
		 * The task the menu belongs to
		 */
		task: {
			type: Object,
			required: true,
		},
		/**
		 * The horizontal position of the context menu
		 */
		x: {
			type: Number,
			default: 0,
		},
		/**
		 * The vertical position of the context menu
		 */
		y: {
			type: Number,
			default: 0,
		},
	},
	emits: ['addSubtask', 'close'],
	data() {
		return {
			position: {
				left: this.x,
				top: this.y,
			},
		}
	},
	computed: {
		/**
		 * Whether the task may be edited, so the menu has options to show
		 *
		 * @return {boolean} If the task is editable
		 */
		editable() {
			return isTaskBulkEditable(this.task)
		},

		menuStyle() {
			return {
				left: `${this.position.left}px`,
				top: `${this.position.top}px`,
			}
		},
	},
	watch: {
		x() {
			this.updatePosition()
		},
		y() {
			this.updatePosition()
		},
	},
	async mounted() {
		// The position is clamped once the menu size is known. Click outside is
		// handled by v-click-outside, which does not cover the context menu key
		// or right clicks in another place, so we handle them here as well.
		document.addEventListener('keydown', this.onDocumentKeydown, true)
		document.addEventListener('contextmenu', this.onDocumentContextMenu, true)
		await this.updatePosition()
		// Move the focus to the first option so the menu is reachable by keyboard.
		this.$refs.menu?.querySelector?.('button')?.focus?.()
	},
	beforeUnmount() {
		document.removeEventListener('keydown', this.onDocumentKeydown, true)
		document.removeEventListener('contextmenu', this.onDocumentContextMenu, true)
	},
	methods: {
		t,

		...mapActions([
			'duplicateTask',
			'scheduleTaskDeletion',
			'togglePinned',
		]),

		/**
		 * Clamps the menu position to the viewport.
		 *
		 * @return {Promise}
		 */
		async updatePosition() {
			await this.$nextTick()
			const rect = this.$refs.menu?.getBoundingClientRect?.() ?? { width: 0, height: 0 }
			this.position = clampContextMenuPosition({
				x: this.x,
				y: this.y,
				width: rect.width || 0,
				height: rect.height || 0,
				viewportWidth: window.innerWidth,
				viewportHeight: window.innerHeight,
			})
		},

		/**
		 * Closes the menu on Escape, keeping the key from closing the selection.
		 *
		 * @param {object} event The keydown event
		 */
		onDocumentKeydown(event) {
			if (event.key !== 'Escape') {
				return
			}
			event.stopPropagation()
			this.close()
		},

		/**
		 * Closes the menu when another context menu is requested outside of it.
		 *
		 * @param {object} event The contextmenu event
		 */
		onDocumentContextMenu(event) {
			if (this.$refs.menu?.contains?.(event.target)) {
				return
			}
			this.close()
		},

		/**
		 * Closes the menu.
		 */
		close() {
			this.$emit('close')
		},

		/**
		 * Asks the task row to open the subtask input.
		 */
		addSubtask() {
			this.$emit('addSubtask')
		},

		/**
		 * Toggles the pinned state of the task.
		 *
		 * @return {Promise}
		 */
		async togglePin() {
			const task = this.task
			this.close()
			await this.togglePinned(task)
		},

		/**
		 * Duplicates the task.
		 *
		 * @return {Promise}
		 */
		async duplicate() {
			const task = this.task
			this.close()
			await this.duplicateTask({ task })
		},

		/**
		 * Schedules the task for deletion.
		 *
		 * @return {Promise}
		 */
		async remove() {
			const task = this.task
			this.close()
			await this.scheduleTaskDeletion(task)
		},
	},
}
</script>

<style lang="scss" scoped>
.task-context-menu {
	position: fixed;
	z-index: 9990; // below modals (9998) and poppers (10000)
	min-width: 200px;
	max-width: min(320px, calc(100vw - 16px));
	max-height: calc(100vh - 16px);
	overflow-y: auto;
	margin: 0;
	padding: 4px;
	list-style: none;
	background-color: var(--color-main-background);
	color: var(--color-main-text);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-element, 8px);
	box-shadow: 0 1px 8px var(--color-box-shadow);
}
</style>
