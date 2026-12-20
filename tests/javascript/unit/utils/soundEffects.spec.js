/**
 * @license AGPL-3.0-or-later
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 */

import {
	COMPLETION_SOUND_IDS,
	DEFAULT_COMPLETION_SOUND,
	DELETE_SOUND,
	getCompletionSoundUrl,
	getSoundUrl,
	isCompletionSoundEnabled,
	isDeletionSoundEnabled,
	normalizeCompletionSound,
	playCompletionSound,
	playTaskCompletionSound,
	playTaskDeletionSound,
} from '../../../../src/utils/soundEffects.js'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Creates a stub for window.Audio exposing the play spy.
 *
 * @param {Function} playImplementation The implementation of play()
 * @return {Function} The Audio constructor stub
 */
const createAudioStub = (playImplementation = () => Promise.resolve()) => {
	const play = vi.fn(playImplementation)
	const AudioStub = vi.fn(function(url) {
		this.url = url
		this.play = play
	})
	AudioStub.play = play
	return AudioStub
}

describe('utils/soundEffects', () => {
	let originalAudio
	let originalWebroots
	let now = new Date('2026-01-01T00:00:00Z').getTime()

	beforeEach(() => {
		// Keep the module level cooldown from leaking between tests.
		now += 10000
		vi.useFakeTimers()
		vi.setSystemTime(now)
		originalAudio = window.Audio
		originalWebroots = window._oc_appswebroots
		window._oc_appswebroots = { tasks: '/apps/tasks' }
	})

	afterEach(() => {
		vi.useRealTimers()
		window.Audio = originalAudio
		if (originalWebroots === undefined) {
			delete window._oc_appswebroots
		} else {
			window._oc_appswebroots = originalWebroots
		}
	})

	/**
	 * Moves the fake clock forward.
	 *
	 * @param {number} ms The milliseconds to advance
	 */
	const advanceClock = (ms) => {
		now += ms
		vi.setSystemTime(now)
	}

	it('normalizes known sound ids and falls back to the default', () => {
		expect(COMPLETION_SOUND_IDS).toContain(DEFAULT_COMPLETION_SOUND)
		COMPLETION_SOUND_IDS.forEach(sound => {
			expect(normalizeCompletionSound(sound)).toBe(sound)
		})
		expect(normalizeCompletionSound('unknown')).toBe(DEFAULT_COMPLETION_SOUND)
		expect(normalizeCompletionSound(undefined)).toBe(DEFAULT_COMPLETION_SOUND)
		expect(normalizeCompletionSound(null)).toBe(DEFAULT_COMPLETION_SOUND)
	})

	it('treats the enabled setting as enabled by default', () => {
		expect(isCompletionSoundEnabled(undefined)).toBe(true)
		expect(isCompletionSoundEnabled(true)).toBe(true)
		expect(isCompletionSoundEnabled(1)).toBe(true)
		expect(isCompletionSoundEnabled('1')).toBe(true)
		expect(isCompletionSoundEnabled(false)).toBe(false)
		expect(isCompletionSoundEnabled(0)).toBe(false)
		expect(isCompletionSoundEnabled('0')).toBe(false)
	})

	it('builds the static sound URL for the selected sound', () => {
		expect(getCompletionSoundUrl('beep')).toBe('/apps/tasks/img/sounds/beep.wav')
		expect(getCompletionSoundUrl('coin-collect')).toBe('/apps/tasks/img/sounds/coin-collect.wav')
		expect(getCompletionSoundUrl('unknown')).toBe(`/apps/tasks/img/sounds/${DEFAULT_COMPLETION_SOUND}.wav`)
	})

	it('plays the selected sound file', () => {
		const AudioStub = createAudioStub()
		window.Audio = AudioStub

		playCompletionSound('coin-collect')

		expect(AudioStub).toHaveBeenCalledTimes(1)
		expect(AudioStub).toHaveBeenCalledWith('/apps/tasks/img/sounds/coin-collect.wav')
		expect(AudioStub.play).toHaveBeenCalledTimes(1)
	})

	it('ignores repeated plays within the cooldown', () => {
		const AudioStub = createAudioStub()
		window.Audio = AudioStub

		playCompletionSound('beep')
		playCompletionSound('beep')
		expect(AudioStub).toHaveBeenCalledTimes(1)

		advanceClock(500)
		playCompletionSound('beep')
		expect(AudioStub).toHaveBeenCalledTimes(2)
	})

	it('swallows a rejected play promise', async () => {
		window.Audio = createAudioStub(() => Promise.reject(new Error('NotAllowedError')))

		expect(() => playCompletionSound('beep')).not.toThrow()
		await Promise.resolve()
	})

	it('does nothing when audio playback is unavailable', () => {
		window.Audio = undefined

		expect(() => playCompletionSound('beep')).not.toThrow()
	})

	it('plays nothing when the completion sound is disabled', () => {
		const AudioStub = createAudioStub()
		window.Audio = AudioStub

		playTaskCompletionSound({ completionSoundEnabled: false, completionSound: 'beep' })
		playTaskCompletionSound({ completionSoundEnabled: 0, completionSound: 'beep' })

		expect(AudioStub).not.toHaveBeenCalled()
	})

	it('plays the configured sound when enabled', () => {
		const AudioStub = createAudioStub()
		window.Audio = AudioStub

		playTaskCompletionSound({ completionSoundEnabled: true, completionSound: 'beep' })

		expect(AudioStub).toHaveBeenCalledWith('/apps/tasks/img/sounds/beep.wav')
		expect(AudioStub.play).toHaveBeenCalledTimes(1)
	})

	it('uses the default sound when no sound is configured', () => {
		const AudioStub = createAudioStub()
		window.Audio = AudioStub

		playTaskCompletionSound({})

		expect(AudioStub).toHaveBeenCalledWith(`/apps/tasks/img/sounds/${DEFAULT_COMPLETION_SOUND}.wav`)
	})

	it('treats the deletion sound setting as enabled by default', () => {
		expect(isDeletionSoundEnabled(undefined)).toBe(true)
		expect(isDeletionSoundEnabled(true)).toBe(true)
		expect(isDeletionSoundEnabled(1)).toBe(true)
		expect(isDeletionSoundEnabled(false)).toBe(false)
		expect(isDeletionSoundEnabled(0)).toBe(false)
		expect(isDeletionSoundEnabled('0')).toBe(false)
	})

	it('builds the URL of the deletion sound file', () => {
		expect(DELETE_SOUND).toBe('filedelete')
		expect(getSoundUrl('filedelete')).toBe('/apps/tasks/img/sounds/filedelete.wav')
	})

	it('plays the deletion sound when enabled', () => {
		const AudioStub = createAudioStub()
		window.Audio = AudioStub

		playTaskDeletionSound({ deletionSoundEnabled: true })

		expect(AudioStub).toHaveBeenCalledTimes(1)
		expect(AudioStub).toHaveBeenCalledWith('/apps/tasks/img/sounds/filedelete.wav')
		expect(AudioStub.play).toHaveBeenCalledTimes(1)
	})

	it('uses the deletion sound by default when the setting is missing', () => {
		const AudioStub = createAudioStub()
		window.Audio = AudioStub

		playTaskDeletionSound({})

		expect(AudioStub).toHaveBeenCalledWith('/apps/tasks/img/sounds/filedelete.wav')
	})

	it('plays nothing when the deletion sound is disabled', () => {
		const AudioStub = createAudioStub()
		window.Audio = AudioStub

		playTaskDeletionSound({ deletionSoundEnabled: false })
		playTaskDeletionSound({ deletionSoundEnabled: 0 })

		expect(AudioStub).not.toHaveBeenCalled()
	})
})
