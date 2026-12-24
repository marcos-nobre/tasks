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
	<ul v-if="items.length" class="energy-diagnostics">
		<li v-for="item in items"
			:key="item.key"
			class="energy-diagnostics__item"
			:class="`energy-diagnostics__item--${item.tone || 'warning'}`">
			<span class="energy-diagnostics__icon" aria-hidden="true">
				<component :is="iconFor(item)" :size="18" />
			</span>
			<span class="energy-diagnostics__message">{{ item.message }}</span>
		</li>
	</ul>
	<p v-else-if="emptyText" class="energy-diagnostics__empty">
		{{ emptyText }}
	</p>
</template>

<script>
import AlertCircleOutline from 'vue-material-design-icons/AlertCircleOutline.vue'
import AlertOutline from 'vue-material-design-icons/AlertOutline.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'

export default {
	name: 'EnergyDiagnostics',
	components: {
		AlertCircleOutline,
		AlertOutline,
		InformationOutline,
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
		iconFor(item) {
			switch (item.tone) {
			case 'error':
				return AlertCircleOutline
			case 'info':
				return InformationOutline
			default:
				return AlertOutline
			}
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-diagnostics {
	list-style: none;
	margin: 0;
	padding: 0;

	&__item {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 10px 12px;
		border-radius: 10px;
		background-color: var(--energy-warning-soft, var(--color-background-dark));

		& + & {
			margin-top: 8px;
		}

		&--error {
			background-color: var(--energy-error-soft, var(--color-background-dark));

			.energy-diagnostics__icon {
				color: var(--energy-error-ink, var(--color-error));
			}
		}

		&--warning .energy-diagnostics__icon {
			color: var(--energy-warning-ink, var(--color-warning));
		}

		&--info {
			background-color: var(--energy-primary-soft, var(--color-background-dark));

			.energy-diagnostics__icon {
				color: var(--energy-icon-color, var(--color-primary-element));
			}
		}
	}

	&__icon {
		flex: 0 0 auto;
		display: inline-flex;
		margin-top: 1px;
	}

	&__message {
		min-width: 0;
		font-size: 0.86rem;
		line-height: 1.35;
		color: var(--color-main-text);
		overflow-wrap: anywhere;
	}

	&__empty {
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
		margin: 4px 0;
	}
}
</style>
