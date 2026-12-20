/**
 * Nextcloud - Tasks
 *
 * @license AGPL-3.0-or-later
 *
 * This library is free software; you can redistribute it and/or
 * modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
 * License as published by the Free Software Foundation; either
 * version 3 of the License, or any later version.
 *
 * This library is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU AFFERO GENERAL PUBLIC LICENSE for more details.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library. If not, see <http://www.gnu.org/licenses/>.
 *
 */

import { generateFilePath } from '@nextcloud/router'

/**
 * Ids of the completion sounds shipped in sounds/.
 * Keep in sync with SettingsService::COMPLETION_SOUNDS.
 */
export const COMPLETION_SOUND_IDS = [
	'bubble-medium',
	'bubble-low',
	'bubble-low-2',
	'beep',
	'coin-collect',
]

export const DEFAULT_COMPLETION_SOUND = 'bubble-medium'

/**
 * Sound played when a task is deleted. Fixed; not part of the selectable
 * completion sounds.
 */
export const DELETE_SOUND = 'filedelete'

/**
 * Minimum delay between two plays, so bulk actions and group drops do not
 * stack multiple overlapping sounds.
 */
const SOUND_COOLDOWN_MS = 400

let lastPlayedAt = 0

/**
 * Normalizes the value of a sound setting. Defaults to enabled, the setting is
 * stored as boolean (server) or 1/0 (after toggling in the UI).
 *
 * @param {boolean|number|string} value The stored setting value
 * @return {boolean} Whether the sound is enabled
 */
function isSoundEnabled(value) {
	if (value === false || value === 0 || value === '0') {
		return false
	}
	return true
}

/**
 * Normalizes a completion sound id to one of the shipped sounds.
 *
 * @param {string} sound The selected sound id
 * @return {string} The normalized sound id
 */
export function normalizeCompletionSound(sound) {
	return COMPLETION_SOUND_IDS.includes(sound) ? sound : DEFAULT_COMPLETION_SOUND
}

/**
 * Normalizes the completion sound setting value.
 *
 * @param {boolean|number|string} value The stored setting value
 * @return {boolean} Whether the completion sound is enabled
 */
export function isCompletionSoundEnabled(value) {
	return isSoundEnabled(value)
}

/**
 * Normalizes the deletion sound setting value.
 *
 * @param {boolean|number|string} value The stored setting value
 * @return {boolean} Whether the deletion sound is enabled
 */
export function isDeletionSoundEnabled(value) {
	return isSoundEnabled(value)
}

/**
 * Builds the URL of a sound file. The files are static assets in sounds/ at the
 * app root and are addressed without index.php.
 *
 * @param {string} sound The sound id
 * @return {string} The URL of the sound file
 */
export function getSoundUrl(sound) {
	return generateFilePath('tasks', 'sounds', sound + '.wav')
}

/**
 * Builds the URL of a completion sound file.
 *
 * @param {string} sound The sound id
 * @return {string} The URL of the sound file
 */
export function getCompletionSoundUrl(sound) {
	return getSoundUrl(normalizeCompletionSound(sound))
}

/**
 * Plays a sound file. Never throws: sound is a non-critical enhancement and
 * blocked autoplay or missing audio support must not break task changes.
 *
 * @param {string} sound The sound id
 */
export function playSound(sound) {
	if (typeof window === 'undefined' || typeof window.Audio !== 'function') {
		return
	}
	const now = Date.now()
	if (now - lastPlayedAt < SOUND_COOLDOWN_MS) {
		return
	}
	lastPlayedAt = now
	try {
		const audio = new window.Audio(getSoundUrl(sound))
		const playback = audio.play()
		if (playback && typeof playback.catch === 'function') {
			playback.catch(() => {})
		}
	} catch (e) {
		console.debug('Could not play sound', e)
	}
}

/**
 * Plays a completion sound.
 *
 * @param {string} sound The sound id
 */
export function playCompletionSound(sound) {
	playSound(normalizeCompletionSound(sound))
}

/**
 * Plays the configured completion sound when it is enabled.
 *
 * @param {object} settings The raw settings object from the settings store
 * @param {boolean|number|string} [settings.completionSoundEnabled] Whether the sound is enabled
 * @param {string} [settings.completionSound] The selected sound id
 */
export function playTaskCompletionSound(settings) {
	if (!isCompletionSoundEnabled(settings?.completionSoundEnabled)) {
		return
	}
	playCompletionSound(settings?.completionSound)
}

/**
 * Plays the task deletion sound when it is enabled.
 *
 * @param {object} settings The raw settings object from the settings store
 * @param {boolean|number|string} [settings.deletionSoundEnabled] Whether the sound is enabled
 */
export function playTaskDeletionSound(settings) {
	if (!isDeletionSoundEnabled(settings?.deletionSoundEnabled)) {
		return
	}
	playSound(DELETE_SOUND)
}
