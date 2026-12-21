<!--
Nextcloud - Tasks

@copyright 2026 Nextcloud Tasks contributors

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
	<NcPopover :triggers="['hover', 'focus']"
		placement="top"
		:delay="300"
		:no-focus-trap="true"
		:no-close-on-click-outside="true">
		<template #trigger>
			<NcButton variant="tertiary-no-background"
				size="small"
				:aria-label="description">
				<template #icon>
					<InformationOutline :size="20" />
				</template>
			</NcButton>
		</template>
		<p class="settings-tooltip__content">
			{{ description }}
		</p>
	</NcPopover>
</template>

<script>
import NcButton from '@nextcloud/vue/components/NcButton'
import NcPopover from '@nextcloud/vue/components/NcPopover'

import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'

export default {
	name: 'SettingsTooltip',
	components: {
		NcButton,
		NcPopover,
		InformationOutline,
	},
	props: {
		description: {
			type: String,
			required: true,
		},
	},
}
</script>

<style lang="scss" scoped>
.settings-tooltip__content {
	margin: 0;
	padding: calc(var(--default-grid-baseline) * 3);
	max-width: 280px;
	color: var(--color-main-text);
	line-height: var(--default-line-height);
}
</style>
