<?php

declare(strict_types=1);
/**
 * @copyright Copyright (c) 2021 Jakob Röhrl <jakob.roehrl@web.de>
 *
 * @author Jakob Röhrl <jakob.roehrl@web.de>
 *
 * @license GNU AGPL version 3 or any later version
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

namespace OCA\Tasks\Dashboard;

use OCA\Tasks\Service\SettingsService;
use OCP\IInitialStateService;
use OCP\IL10N;

use PHPUnit\Framework\TestCase;

class TasksWidgetTest extends TestCase {
	private $widget;
	private $settingsService;
	private $initialStateService;

	protected function setUp(): void {
		$l10n = $this->getMockBuilder(IL10N::class)->getMock();
		$this->settingsService = $this->getMockBuilder(SettingsService::class)
			->disableOriginalConstructor()
			->getMock();
		$this->initialStateService = $this->getMockBuilder(IInitialStateService::class)->getMock();
		$this->widget = new class($l10n, $this->settingsService, $this->initialStateService) extends TasksWidget {
			public function exposeProvideSettingsInitialState(): void {
				$this->provideSettingsInitialState();
			}
		};
	}

	public function testProvidesSettingsAsInitialState() {
		$this->settingsService->expects($this->once())
			->method('get')
			->willReturn([
				'completionSoundEnabled' => false,
				'completionSound' => 'beep',
			]);

		$provided = [];
		$this->initialStateService->expects($this->exactly(2))
			->method('provideInitialState')
			->willReturnCallback(function ($appName, $key, $value) use (&$provided) {
				$provided[$key] = [$appName, $value];
			});

		$this->widget->exposeProvideSettingsInitialState();

		$this->assertEquals(['tasks', false], $provided['completionSoundEnabled']);
		$this->assertEquals(['tasks', 'beep'], $provided['completionSound']);
	}
}
