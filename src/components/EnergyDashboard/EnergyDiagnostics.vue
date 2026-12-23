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
			{{ item.message }}
		</li>
	</ul>
	<p v-else class="energy-diagnostics__empty">
		{{ emptyText }}
	</p>
</template>

<script>
export default {
	name: 'EnergyDiagnostics',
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
}
</script>

<style lang="scss" scoped>
.energy-diagnostics {
	list-style: none;
	margin: 0;
	padding: 0;

	&__item {
		padding: 8px 12px;
		border-radius: var(--border-radius);
		background-color: var(--color-background-dark);
		border-left: 3px solid var(--color-warning, var(--color-error));

		& + & {
			margin-top: 6px;
		}

		&--error {
			border-left-color: var(--color-error);
		}

		&--info {
			border-left-color: var(--color-primary-element);
		}
	}

	&__empty {
		color: var(--color-text-lighter);
		margin: 4px 0;
	}
}
</style>
