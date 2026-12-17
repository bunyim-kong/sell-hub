<?php

namespace App\Http\Requests;

use App\Support\BusinessDate;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;

class SalesPeriodRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'date' => ['nullable', 'date_format:Y-m-d'],
            'month' => ['nullable', 'date_format:Y-m'],
        ];
    }

    /** @return array{CarbonImmutable, CarbonImmutable} */
    public function period(): array
    {
        $filters = $this->validated();
        $day = isset($filters['date']) ? BusinessDate::day($filters['date']) : BusinessDate::today();
        $month = isset($filters['month']) ? BusinessDate::day($filters['month'].'-01') : $day->startOfMonth();

        return [$day, $month];
    }
}
