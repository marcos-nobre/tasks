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
	<section class="energy-widget">
		<header class="energy-widget__header">
			<span v-if="icon"
				class="energy-widget__icon"
				:class="`energy-widget__icon--${iconTone}`"
				aria-hidden="true">
				<component :is="icon" :size="20" />
			</span>
			<div class="energy-widget__titles">
				<h2 class="energy-widget__title">
					{{ title }}
				</h2>
				<p v-if="subtitle" class="energy-widget__subtitle">
					{{ subtitle }}
				</p>
			</div>
			<div v-if="$slots.actions" class="energy-widget__actions">
				<slot name="actions" />
			</div>
		</header>
		<div class="energy-widget__body">
			<slot />
		</div>
	</section>
</template>

<script>
export default {
	name: 'EnergyWidgetCard',
	props: {
		title: {
			type: String,
			required: true,
		},
		subtitle: {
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
}
</script>

<style lang="scss" scoped>
.energy-widget {
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	min-width: 0;
	padding: 16px;
	background-color: var(--energy-card-bg, var(--color-main-background));
	border: 1px solid var(--energy-card-border, var(--color-border));
	border-radius: var(--energy-card-radius, var(--border-radius-large, 12px));

	&__header {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-bottom: 12px;
	}

	&__icon {
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		border-radius: 10px;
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

		&--info {
			background-color: var(--energy-primary-soft, var(--color-background-dark));
			color: var(--energy-icon-color, var(--color-info, var(--color-primary-element)));
		}
	}

	&__titles {
		flex: 1 1 auto;
		min-width: 0;
	}

	&__title {
		margin: 0;
		font-size: 1rem;
		font-weight: 600;
		line-height: 1.25;
		color: var(--color-main-text);
	}

	&__subtitle {
		margin: 2px 0 0 0;
		font-size: 0.8rem;
		line-height: 1.35;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
	}

	&__actions {
		flex: 0 0 auto;
		margin-left: auto;
	}

	&__body {
		flex: 1 1 auto;
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
	}
}
</style>
