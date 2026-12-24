<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;

/**
 * Saves pictures as WebP in two sizes, without the metadata of the original file.
 */
class ImageStore
{
    private const int LARGE = 1200;

    private const int THUMBNAIL = 480;

    public function store(string $file, string $folder): string
    {
        $content = file_get_contents($file);
        $source = $content === false ? false : @imagecreatefromstring($content);

        if (! $source) {
            throw new InvalidArgumentException("Unreadable image [{$file}].");
        }

        $path = $folder.'/'.Str::lower(Str::ulid()).'.webp';
        Storage::disk('public')->put($path, $this->resize($source, self::LARGE));
        Storage::disk('public')->put(self::thumbnail($path), $this->resize($source, self::THUMBNAIL));

        return $path;
    }

    public function delete(?string $path): void
    {
        if ($path) {
            Storage::disk('public')->delete([$path, self::thumbnail($path)]);
        }
    }

    public static function thumbnail(string $path): string
    {
        return Str::replaceLast('.webp', '-small.webp', $path);
    }

    private function resize(\GdImage $source, int $maxSide): string
    {
        $width = imagesx($source);
        $height = imagesy($source);
        $ratio = min(1, $maxSide / max($width, $height));
        $target = imagecreatetruecolor(max(1, (int) round($width * $ratio)), max(1, (int) round($height * $ratio)));

        imagealphablending($target, false);
        imagesavealpha($target, true);
        imagecopyresampled($target, $source, 0, 0, 0, 0, imagesx($target), imagesy($target), $width, $height);

        ob_start();
        imagewebp($target, null, 82);

        return (string) ob_get_clean();
    }
}
