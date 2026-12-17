import TaskBulkDueDateDialog from '../../../../../src/components/TaskBulk/TaskBulkDueDateDialog.vue'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: {
		props: ['disabled'],
		emits: ['click'],
		template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
	},
}

const mountDialog = (props = {}) => shallowMount(TaskBulkDueDateDialog, {
	props,
	global: { stubs },
})

describe('TaskBulkDueDateDialog.vue', () => {
	'use strict'

	it('defaults the all-day flag to the given setting', () => {
		expect(mountDialog().vm.allDay).toBe(false)
		expect(mountDialog({ defaultAllDay: true }).vm.allDay).toBe(true)
	})

	it('emits the picked date with the picked time', () => {
		const wrapper = mountDialog()
		wrapper.vm.setDate(new Date(2019, 4, 20))
		wrapper.vm.setAllDay(false)
		wrapper.vm.setTime(new Date(2019, 4, 20, 14, 30))
		wrapper.vm.apply()

		const emitted = wrapper.emitted('apply')
		expect(emitted).toHaveLength(1)
		const { date, allDay } = emitted[0][0]
		expect(allDay).toBe(false)
		expect(date.getFullYear()).toBe(2019)
		expect(date.getMonth()).toBe(4)
		expect(date.getDate()).toBe(20)
		expect(date.getHours()).toBe(14)
		expect(date.getMinutes()).toBe(30)
	})

	it('ignores the time for all-day dates', () => {
		const wrapper = mountDialog({ defaultAllDay: true })
		wrapper.vm.setDate(new Date(2019, 4, 20, 8))
		wrapper.vm.setTime(new Date(2019, 4, 20, 14, 30))
		wrapper.vm.apply()

		const { date, allDay } = wrapper.emitted('apply')[0][0]
		expect(allDay).toBe(true)
		expect(date.getHours()).toBe(0)
		expect(date.getMinutes()).toBe(0)
	})

	it('does not emit without a picked date', () => {
		const wrapper = mountDialog()
		wrapper.vm.apply()
		expect(wrapper.emitted('apply')).toBeUndefined()
	})

	it('emits close and remove from the action buttons', async () => {
		const wrapper = mountDialog()
		const buttons = wrapper.findAll('button')
		expect(buttons).toHaveLength(3)

		await buttons[0].trigger('click')
		expect(wrapper.emitted('close')).toHaveLength(1)

		// The apply button is disabled until a date is picked.
		expect(buttons[2].attributes('disabled')).toBeDefined()

		await buttons[1].trigger('click')
		expect(wrapper.emitted('remove')).toHaveLength(1)

		wrapper.vm.setDate(new Date(2019, 4, 20))
		await wrapper.vm.$nextTick()
		expect(wrapper.findAll('button')[2].attributes('disabled')).toBeUndefined()
		await wrapper.findAll('button')[2].trigger('click')
		expect(wrapper.emitted('apply')).toHaveLength(1)
	})
})
