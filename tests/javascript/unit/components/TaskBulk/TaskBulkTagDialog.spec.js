import TaskBulkTagDialog from '../../../../../src/components/TaskBulk/TaskBulkTagDialog.vue'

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

const mountDialog = (props = {}) => shallowMount(TaskBulkTagDialog, {
	props,
	global: { stubs },
})

describe('TaskBulkTagDialog.vue', () => {
	'use strict'

	it('offers the known tags and remembers newly created ones', () => {
		const wrapper = mountDialog({ options: ['home', 'work', 'home'] })
		expect(wrapper.vm.availableOptions).toEqual(['home', 'work'])

		// The select emits option:created for a new tag and update:model-value
		// with the new selection afterwards.
		wrapper.vm.rememberTag(' urgent ')
		wrapper.vm.setSelectedTags(['urgent'])
		expect(wrapper.vm.availableOptions).toEqual(['home', 'work', 'urgent'])
		expect(wrapper.vm.selectedTags).toEqual(['urgent'])

		wrapper.vm.apply()
		expect(wrapper.emitted('apply')[0][0]).toEqual({ tags: ['urgent'], mode: 'add' })
	})

	it('ignores empty and duplicate created tags', () => {
		const wrapper = mountDialog({ options: ['home'] })
		wrapper.vm.rememberTag('  ')
		wrapper.vm.rememberTag(null)
		wrapper.vm.rememberTag('home')
		expect(wrapper.vm.availableOptions).toEqual(['home'])
	})

	it('emits the selected tags and mode', () => {
		const wrapper = mountDialog({ options: ['home', 'work'] })
		wrapper.vm.setMode('remove')
		wrapper.vm.setSelectedTags(['work'])
		wrapper.vm.apply()

		expect(wrapper.emitted('apply')).toHaveLength(1)
		expect(wrapper.emitted('apply')[0][0]).toEqual({ tags: ['work'], mode: 'remove' })
	})

	it('ignores unsupported modes and empty tag selections', () => {
		const wrapper = mountDialog()
		wrapper.vm.setMode('invalid')
		expect(wrapper.vm.mode).toBe('add')

		wrapper.vm.apply()
		expect(wrapper.emitted('apply')).toBeUndefined()
	})

	it('emits close and applies from the action buttons', async () => {
		const wrapper = mountDialog({ options: ['home'] })
		const buttons = wrapper.findAll('button')
		expect(buttons).toHaveLength(2)

		expect(buttons[1].attributes('disabled')).toBeDefined()

		await buttons[0].trigger('click')
		expect(wrapper.emitted('close')).toHaveLength(1)

		wrapper.vm.setSelectedTags(['home'])
		await wrapper.vm.$nextTick()
		expect(wrapper.findAll('button')[1].attributes('disabled')).toBeUndefined()
		await wrapper.findAll('button')[1].trigger('click')
		expect(wrapper.emitted('apply')).toHaveLength(1)
	})
})
