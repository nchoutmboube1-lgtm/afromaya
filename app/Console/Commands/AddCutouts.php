<?php

namespace App\Console\Commands;

use App\Models\Product;
use App\Services\ImageStore;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;

#[Signature('catalogue:cutouts
    {folder : Dossier contenant une photo détourée <slug>.webp par produit}
    {--replace : Remplace aussi les photos détourées déjà en place}
    {--remove=* : Slug d’un produit qui doit retrouver sa photo d’origine}')]
#[Description('Met une photo détourée en première place des produits, et garde leurs photos d’origine derrière')]
class AddCutouts extends Command
{
    /**
     * Can be run again: a product whose first photo is already cut out is left alone, unless --replace is given.
     */
    public function handle(ImageStore $images): int
    {
        $folder = rtrim($this->argument('folder'), '/\\');

        if (! File::isDirectory($folder)) {
            $this->error("Dossier introuvable : {$folder}");

            return self::FAILURE;
        }

        [$added, $replaced, $removed] = [0, 0, 0];

        foreach (File::glob("{$folder}/*.webp") as $file) {
            $product = Product::with('images')->firstWhere('slug', basename($file, '.webp'));
            $first = $product?->images->first();
            $isCutOut = $this->isCutOut($first?->path);

            if (! $product || ($isCutOut && ! $this->option('replace'))) {
                continue;
            }

            $path = $images->store($file, 'products');

            if ($isCutOut) {
                $previous = $first->path;
                $first->update(['path' => $path]);
                $images->delete($previous);
                $replaced++;

                continue;
            }

            $product->images()->increment('position');
            $product->images()->create(['path' => $path, 'position' => 0]);
            $added++;
        }

        foreach ($this->option('remove') as $slug) {
            $product = Product::with('images')->firstWhere('slug', $slug);
            $first = $product?->images->first();

            if (! $first || $product->images->count() < 2 || ! $this->isCutOut($first->path)) {
                continue;
            }

            $first->delete();
            $images->delete($first->path);
            $removed++;
        }

        $this->info("{$added} photos détourées ajoutées, {$replaced} remplacées, {$removed} retirées.");

        return self::SUCCESS;
    }

    /**
     * Cut out pictures have a transparent corner. One corner can touch the product, so all four are read.
     */
    private function isCutOut(?string $path): bool
    {
        $content = $path ? Storage::disk('public')->get(ImageStore::thumbnail($path)) : null;
        $image = $content ? @imagecreatefromstring($content) : false;

        if (! $image) {
            return false;
        }

        [$right, $bottom] = [imagesx($image) - 1, imagesy($image) - 1];

        foreach ([[0, 0], [$right, 0], [0, $bottom], [$right, $bottom]] as [$x, $y]) {
            if (imagecolorsforindex($image, imagecolorat($image, $x, $y))['alpha'] > 100) {
                return true;
            }
        }

        return false;
    }
}
