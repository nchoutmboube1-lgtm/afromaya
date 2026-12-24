<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('orders:cancel-unpaid')->everyTenMinutes()->withoutOverlapping();
Schedule::command('deliveries:refresh')->hourly()->withoutOverlapping();
