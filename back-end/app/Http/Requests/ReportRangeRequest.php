<?php

namespace App\Http\Requests;

use App\Support\BusinessDate;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class ReportRangeRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'preset' => ['nullable', Rule::in(['this-month', 'last-month'])],
            'start' => ['required_with:end', 'date_format:Y-m-d'],
            'end' => ['required_with:start', 'date_format:Y-m-d', 'after_or_equal:start'],
            'page' => ['sometimes', 'integer', 'min:1'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isEmpty() && $this->filled('start') && $this->filled('end')) {
                [$start, $end] = $this->range();

                if ($start->addDays(365)->lessThan($end)) {
                    $validator->errors()->add('end', 'Choose a reporting period of 366 days or fewer.');
                }
            }
        }];
    }

    /** @return array{CarbonImmutable, CarbonImmutable} */
    public function range(): array
    {
        if ($this->filled('start') && $this->filled('end')) {
            return [BusinessDate::day($this->string('start')->toString()), BusinessDate::day($this->string('end')->toString())];
        }

        $month = BusinessDate::today()->startOfMonth();
        if ($this->input('preset') === 'last-month') {
            $month = $month->subMonth();
        }

        return [$month, $month->endOfMonth()->startOfDay()];
    }
}
