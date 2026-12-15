<?php

namespace Database\Seeders;

use App\Models\Activity;
use App\Models\Product;
use App\Models\User;
use App\Services\ReceiveStock;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProductSeeder extends Seeder
{
    // FirstEntry worksheet, rows 3–48: code, name, Khmer name, beginning quantity, minimum stock.
    private const PRODUCTS = [
        ['SP001', 'Mask', 'ម៉ាស​', 9, 2],
        ['SP002', 'Krama Scarf', 'ក្រម៉ាបង់ក', 4, 1],
        ['SP003', 'Waist bag', 'កាបូបពាក់ចង្កេះ', 10, 2],
        ['SP004', 'Bag tablet case', 'កាបូបដាក់ Tablet', 5, 1],
        ['SP005', 'Cupboard mat', 'ទ្រនាប់ចាន', 4, 1],
        ['SP006', 'Table Cloth', 'កំរាលតុ', 7, 2],
        ['SP007', 'Apron', 'អៀម', 5, 1],
        ['SP008', 'Scarf', 'ក្រម៉ា', 4, 1],
        ['SP009', 'Large pen bag', 'កាបូកដាក់ប៊ិកធំ', 10, 2],
        ['SP010', 'Small pen bag', 'កាបូបដាក់ប៊ិកតូច', 11, 2],
        ['SP011', 'Back bag', 'កាបូបរៀនស្ពាយក្រោយ', 2, 1],
        ['SP012', 'Large krama case bag', 'កាបូបក្រម៉ាចងធំ', 12, 2],
        ['SP013', 'Small scarf back bag', 'កាបូបក្រម៉ាចងតូច', 12, 2],
        ['SP014', 'Medium krama', 'កាបូបក្រម៉ាចងល្មម', 17, 3],
        ['SP015', 'Shoulder Bage style', 'កាបូបស្ពាយចំហៀង', 2, 1],
        ['SP016', 'Hat', 'មួក', 8, 2],
        ['SP017', 'Mat bamboo coaste', 'ទ្រនាប់កែវ', 6, 1],
        ['SP018', 'Bagpack shoulder', 'កាបូបស្ពាយជំហៀង', 2, 1],
        ['SP019', 'Ladies bow ties', 'បូរស្រ្តី', 3, 1],
        ['SP020', 'Mini pouch', 'កាបូបតូចល្មម', 10, 2],
        ['SP021', 'Small pouch', 'កាបូបតូច', 10, 2],
        ['SP022', 'Scarf styles', 'ម៉ូតក្រម៉ា', 4, 1],
        ['SP023', 'T-shirts', 'អាវកតាំង', 29, 4],
        ['SP024', 'Open-necked shirts', 'អាវក្រណាត់កបើក', 7, 1],
        ['SP025', 'Baby aprons', 'អៀមកូនក្មេង', 1, 0],
        ['SP026', 'Baby wraps', 'កន្សែងរុំក្មេង', 1, 0],
        ['SP027', 'Round-neck t-shirts', 'អាវយឺតកមូល', 14, 2],
        ['SP028', 'Girl\'s  krama dress', 'រ៉ូបក្មេងស្រី', 3, 1],
        ['SP029', 'Tobe bage', 'ក្រម៉ាស្ពាយជំហៀង', 3, 1],
        ['SP030', 'Tie Lady', 'ក្រវ៉ាត់ស្រី', 1, 0],
        ['SP031', 'Boys\' ties', 'ក្រវ៉ាត់កប្រុស', 9, 2],
        ['SP032', 'Curtains', 'វាំងនន', 1, 0],
        ['SP033', 'Bags', 'កាបូបបេ', 2, 0],
        ['SP034', 'Bathrob', 'អាវងូតទឹក', 2, 0],
        ['SP035', 'Folder bag', 'កាបូបសឺរមី', 1, 0],
        ['SP036', 'Pants', 'ខោ', 1, 0],
        ['SP037', 'Moon shoulder bag', 'កាបូបស្ពាយជំហៀង', 8, 2],
        ['SP038', 'ពានៀ', 'ពានៀ', 2, 0],
        ['SP039', 'Plastic bag', 'កាបូបកាវ', 2, 0],
        ['SP040', 'Shirt Ah ja', 'អាវអាចារ្យ', 1, 0],
        ['SP041', 'Baning Hand women', 'កាបូបដៃកន្ទេល', 1, 0],
        ['SP042', 'Krama fabrics', 'ក្រណាត់ក្រម៉ា', 1, 0],
        ['SP043', 'Krama  bag', 'កាបូបក្រម៉ាស្ពាយ', 1, 0],
        ['SP044', 'Small Phillow case', 'ស្រោមខ្នើយតូច', 1, 0],
        ['SP045', 'Pen case', 'កាបូបប៊ិក', 2, 0],
        ['SP046', 'Big Hand bags', 'កាបូបយួរដៃធំ', 4, 1],
    ];

    public function run(ReceiveStock $receive): void
    {
        if (! app()->environment('local', 'testing')) {
            return;
        }

        $this->call(AdminSeeder::class);

        $admin = User::query()->where('email', AdminSeeder::DEMO_EMAIL)
            ->where('role', 'admin')->where('is_active', true)
            ->firstOrFail();

        DB::transaction(function () use ($admin, $receive): void {
            foreach (self::PRODUCTS as [$code, $name, $nameKm, $quantity, $reorderPoint]) {
                $product = Product::query()->firstOrCreate(['code' => $code], [
                    'name' => $name,
                    'name_km' => $nameKm,
                    'unit_cost' => '0.00',
                    'selling_price' => '0.00',
                    'reorder_point' => $reorderPoint,
                ]);

                if (! $product->wasRecentlyCreated) {
                    continue;
                }

                Activity::record('product.created', $product, $admin, ['source' => 'workbook_seed']);
                $receive($admin, [
                    'request_key' => Str::uuid()->toString(),
                    'product_id' => $product->id,
                    'quantity' => $quantity,
                    'unit_cost' => $product->unit_cost,
                    'note' => 'January 2025 workbook opening stock',
                ], opening: true);
            }
        }, 5);
    }
}
