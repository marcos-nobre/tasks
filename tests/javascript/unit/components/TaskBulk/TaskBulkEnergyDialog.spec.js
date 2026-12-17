import TaskBulkEnergyDialog from '../../../../../src/components/TaskBulk/TaskBulkEnergyDialog.vue'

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

const mountDialog = () => shallowMount(TaskBulkEnergyDialog, {
	global: { stubs },
})

describe('TaskBulkEnergyDialog.vue', () => {
	'use strict'

	it('offers the keep, unrated and rating options', () => {
		const wrapper = mountDialog()
		expect(wrapper.vm.durationOptions.map(option => option.value))
			.toEqual([null, 0, 1, 2, 3, 4, 5])
		expect(wrapper.vm.durationOption.label).toBe('Keep current')
		expect(wrapper.vm.canApply).toBe(false)
	})

	it('emits only the changed rating', () => {
		const wrapper = mountDialog()
		wrapper.vm.duration = 3
		wrapper.vm.apply()
		expect(wrapper.emitted('apply')[0][0]).toEqual({ time: 3 })

		const second = mountDialog()
		second.vm.complexity = 0
		second.vm.apply()
		expect(second.emitted('apply')[0][0]).toEqual({ complexity: 0 })

		const third = mountDialog()
		third.vm.duration = 2
		third.vm.complexity = 5
		third.vm.apply()
		expect(third.emitted('apply')[0][0]).toEqual({ time: 2, complexity: 5 })
	})

	it('does not emit when no rating changed', () => {
		const wrapper = mountDialog()
		wrapper.vm.apply()
		expect(wrapper.emitted('apply')).toBeUndefined()
	})

	it('emits close and applies from the action buttons', async () => {
		const wrapper = mountDialog()
		const buttons = wrapper.findAll('button')
		expect(buttons).toHaveLength(2)
		expect(buttons[1].attributes('disabled')).toBeDefined()

		await buttons[0].trigger('click')
		expect(wrapper.emitted('close')).toHaveLength(1)

		wrapper.vm.duration = 4
		await wrapper.vm.$nextTick()
		expect(wrapper.findAll('button')[1].attributes('disabled')).toBeUndefined()
		await wrapper.findAll('button')[1].trigger('click')
		expect(wrapper.emitted('apply')).toHaveLength(1)
	})
})
