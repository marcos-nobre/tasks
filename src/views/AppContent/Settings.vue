<!--
Nextcloud - Tasks

@author Raimund Schlüßler
@copyright 2018 Raimund Schlüßler <raimund.schluessler@mailbox.org>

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
	<div class="settings-page reactive">
		<NcSettingsSection :name="t('tasks', 'Tasks settings')">
			<ul class="settings-page__list">
				<li>
					<label for="defaultCalendar">
						{{ t('tasks', 'Default list') }}
					</label>
					<select id="defaultCalendar" v-model="defaultCalendarId">
						<option v-for="calendar in calendars"
							:key="calendar.id"
							:value="calendar.id">
							{{ calendar.displayName }}
						</option>
					</select>
				</li>
				<li>
					<NcCheckboxRadioSwitch :model-value="energyEnabled"
						@update:model-value="value => setSetting({ type: 'energyEnabled', value: value ? 1 : 0 })">
						{{ t('tasks', 'Energy management') }}
					</NcCheckboxRadioSwitch>
				</li>
				<li>
					<NcCheckboxRadioSwitch :model-value="loadCompletedOnStart"
						@update:model-value="value => setSetting({ type: 'loadCompletedOnStart', value: value ? 1 : 0 })">
						{{ t('tasks', 'Load completed tasks automatically') }}
					</NcCheckboxRadioSwitch>
				</li>
				<li v-if="loadCompletedOnStart">
					<label for="completedMonths">
						{{ t('tasks', 'Completed tasks period') }}
					</label>
					<select id="completedMonths"
						:value="completedMonths"
						@change="setSetting({ type: 'completedMonths', value: +$event.target.value })">
						<option v-for="option in completedMonthsOptions"
							:key="option.id"
							:value="option.id">
							{{ option.name }}
						</option>
					</select>
				</li>
				<li>
					<NcCheckboxRadioSwitch :model-value="completionSoundEnabled"
						@update:model-value="value => setSetting({ type: 'completionSoundEnabled', value: value ? 1 : 0 })">
						{{ t('tasks', 'Play a sound when completing a task') }}
					</NcCheckboxRadioSwitch>
				</li>
				<li v-if="completionSoundEnabled">
					<label for="completionSound">
						{{ t('tasks', 'Completion sound') }}
					</label>
					<select id="completionSound"
						:value="completionSound"
						@change="changeCompletionSound($event.target.value)">
						<option v-for="sound in soundOptions"
							:key="sound.id"
							:value="sound.id">
							{{ sound.name }}
						</option>
					</select>
				</li>
				<li>
					<NcCheckboxRadioSwitch :model-value="deletionSoundEnabled"
						@update:model-value="value => setSetting({ type: 'deletionSoundEnabled', value: value ? 1 : 0 })">
						{{ t('tasks', 'Play a sound when deleting a task') }}
					</NcCheckboxRadioSwitch>
				</li>
			</ul>
		</NcSettingsSection>
		<NcSettingsSection :name="t('tasks', 'Visibility of Smart Collections')">
			<ul class="settings-page__list">
				<li v-for="collection in collections"
					:key="collection.id"
					class="settings-page__collection">
					<component :is="collection.icon" :size="20" />
					<span class="label-container">
						<label :for="'visibilityCollection-' + collection.id">
							{{ collection.displayName }}
						</label>
					</span>
					<select :id="'visibilityCollection-' + collection.id"
						:value="collection.show"
						@change="setVisibility({ id: collection.id, show: +$event.target.value })">
						<option v-for="collectionOption in collectionOptions"
							:key="collectionOption.id"
							:value="collectionOption.id">
							{{ collectionOption.name }}
						</option>
					</select>
				</li>
			</ul>
		</NcSettingsSection>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import NcCheckboxRadioSwitch from '@nextcloud/vue/components/NcCheckboxRadioSwitch'
import NcSettingsSection from '@nextcloud/vue/components/NcSettingsSection'

import CalendarToday from 'vue-material-design-icons/CalendarToday.vue'
import CalendarWeek from 'vue-material-design-icons/CalendarWeek.vue'
import CircleOutline from 'vue-material-design-icons/CircleOutline.vue'
import Check from 'vue-material-design-icons/Check.vue'
import Star from 'vue-material-design-icons/StarOutline.vue'
import TrendingUp from 'vue-material-design-icons/TrendingUp.vue'

import { mapState, mapGetters, mapActions } from 'vuex'

import { normalizeCompletionSound, playCompletionSound } from '../../utils/soundEffects.js'

export default {
	components: {
		NcCheckboxRadioSwitch,
		NcSettingsSection,
		CalendarToday,
		CalendarWeek,
		CircleOutline,
		Check,
		Star,
		TrendingUp,
	},
	data() {
		return {
			collectionOptions: [
				{
					id: 0,
					name: t('tasks', 'Hidden'),
				},
				{
					id: 1,
					name: t('tasks', 'Visible'),
				},
				{
					id: 2,
					name: t('tasks', 'Automatic'),
				},
			],
			completedMonthsOptions: [
				{
					id: 1,
					name: t('tasks', '1 month'),
				},
				{
					id: 3,
					name: t('tasks', '3 months'),
				},
				{
					id: 6,
					name: t('tasks', '6 months'),
				},
				{
					id: 12,
					name: t('tasks', '12 months'),
				},
				{
					id: 0,
					name: t('tasks', 'All completed'),
				},
			],
			soundOptions: [
				{
					id: 'bubble-medium',
					name: t('tasks', 'Bubble (medium)'),
				},
				{
					id: 'bubble-low',
					name: t('tasks', 'Bubble (low)'),
				},
				{
					id: 'bubble-low-2',
					name: t('tasks', 'Bubble (low, alternate)'),
				},
				{
					id: 'beep',
					name: t('tasks', 'Beep'),
				},
				{
					id: 'coin-collect',
					name: t('tasks', 'Coin collect'),
				},
			],
		}
	},
	computed: {
		defaultCalendarId: {
			get() {
				const cal = this.$store.getters.getDefaultCalendar
				return cal ? cal.id : ''
			},
			set(value) {
				this.$store.dispatch('setSetting', { type: 'defaultCalendarId', value })
			},
		},
		...mapState({
			collections: state => state.collections.collections,
		}),
		...mapGetters({
			calendars: 'getSortedWritableCalendars',
			energyEnabled: 'energyEnabled',
			loadCompletedOnStart: 'loadCompletedOnStart',
			completedMonths: 'completedMonths',
			completionSoundEnabled: 'completionSoundEnabled',
			completionSound: 'completionSound',
			deletionSoundEnabled: 'deletionSoundEnabled',
		}),
	},
	methods: {
		t,

		...mapActions([
			'setVisibility',
			'setSetting',
		]),

		/**
		 * Saves the selected completion sound and plays it as a preview.
		 *
		 * The setSetting action returns a Promise that never resolves, so it
		 * must not be awaited before playing the preview.
		 *
		 * @param {string} sound The selected sound id
		 */
		changeCompletionSound(sound) {
			const id = normalizeCompletionSound(sound)
			this.setSetting({ type: 'completionSound', value: id })
			playCompletionSound(id)
		},
	},
}
</script>

<style lang="scss" scoped>
.settings-page {
	width: 100%;
}

.settings-page__list {
	list-style: none;
	padding: 0;
	margin: 0;

	li {
		display: flex;
		align-items: center;
		gap: calc(var(--default-grid-baseline) * 3);
		min-height: var(--default-clickable-area);

		.material-design-icon {
			flex: 0 0 auto;
		}

		.label-container {
			white-space: nowrap;
			text-overflow: ellipsis;
			overflow: hidden;
			display: flex;
			align-items: center;
		}

		select {
			min-width: 150px;
			text-overflow: ellipsis;
			margin-left: auto;
		}

		label {
			white-space: nowrap;
			padding-right: 10px;
		}
	}
}
</style>
