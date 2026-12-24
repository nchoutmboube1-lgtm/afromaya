<?php

namespace App\Models\Concerns;

trait HasTranslations
{
    /**
     * Text in the current language, or in the first language that has one.
     */
    public function translate(string $attribute, ?string $locale = null): ?string
    {
        $texts = array_filter($this->{$attribute} ?? [], fn (?string $text): bool => filled($text));

        return $texts[$locale ?? app()->getLocale()] ?? (reset($texts) ?: null);
    }
}
