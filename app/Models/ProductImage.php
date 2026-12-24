<?php

namespace App\Models;

use App\Services\ImageStore;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

#[Fillable(['path', 'alt', 'position'])]
class ProductImage extends Model
{
    public function url(): string
    {
        return Storage::disk('public')->url($this->path);
    }

    public function thumbnailUrl(): string
    {
        return Storage::disk('public')->url(ImageStore::thumbnail($this->path));
    }
}
