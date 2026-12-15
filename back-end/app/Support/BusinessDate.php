<?php

namespace App\Support;

use Carbon\CarbonImmutable;

final class BusinessDate
{
    public const ZONE = 'Asia/Phnom_Penh';

    public static function today(): CarbonImmutable
    {
        return CarbonImmutable::today(self::ZONE);
    }

    public static function day(string $date): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $date, self::ZONE);
    }
}
