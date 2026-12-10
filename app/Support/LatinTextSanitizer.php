<?php

namespace App\Support;

class LatinTextSanitizer
{
    /**
     * Common Cyrillic / Unicode homoglyphs and punctuation that frequently sneak in
     * via copy-paste from PDFs, OCR, or messaging apps and break MySQL latin1 columns
     * (Error 1366 Incorrect string value / Error 1267 Illegal mix of collations).
     */
    private const REPLACEMENTS = [
        // Cyrillic uppercase homoglyphs -> Latin uppercase
        "\u{0410}" => 'A', // А
        "\u{0412}" => 'B', // В
        "\u{0421}" => 'C', // С
        "\u{0415}" => 'E', // Е
        "\u{041D}" => 'H', // Н
        "\u{0406}" => 'I', // І
        "\u{0408}" => 'J', // Ј
        "\u{041A}" => 'K', // К
        "\u{041C}" => 'M', // М
        "\u{041E}" => 'O', // О
        "\u{0420}" => 'P', // Р
        "\u{0405}" => 'S', // Ѕ
        "\u{0422}" => 'T', // Т
        "\u{0425}" => 'X', // Х
        "\u{0423}" => 'Y', // У

        // Cyrillic lowercase homoglyphs -> Latin lowercase
        "\u{0430}" => 'a', // а
        "\u{0432}" => 'b', // в
        "\u{0441}" => 'c', // с
        "\u{0435}" => 'e', // е
        "\u{043D}" => 'h', // н
        "\u{0456}" => 'i', // і
        "\u{0458}" => 'j', // ј
        "\u{043A}" => 'k', // к
        "\u{043C}" => 'm', // м
        "\u{043E}" => 'o', // о
        "\u{0440}" => 'p', // р
        "\u{0455}" => 's', // ѕ
        "\u{0442}" => 't', // т
        "\u{0445}" => 'x', // х
        "\u{0443}" => 'y', // у

        // Common whitespace & invisible characters
        "\u{00A0}" => ' ', // Non-breaking space
        "\u{2007}" => ' ', // Figure space
        "\u{202F}" => ' ', // Narrow no-break space
        "\u{200B}" => '',  // Zero-width space
        "\u{200C}" => '',  // Zero-width non-joiner
        "\u{200D}" => '',  // Zero-width joiner
        "\u{FEFF}" => '',  // BOM / Zero-width no-break space
        "\u{00AD}" => '',  // Soft hyphen

        // Common Unicode dashes & quotes
        "\u{2010}" => '-',
        "\u{2011}" => '-',
        "\u{2012}" => '-',
        "\u{2013}" => '-',
        "\u{2014}" => '-',
        "\u{2212}" => '-',
        "\u{2018}" => "'",
        "\u{2019}" => "'",
        "\u{201C}" => '"',
        "\u{201D}" => '"',
    ];

    /**
     * Normalize homoglyphs and strip/transliterate any remaining non-latin1 characters
     * so the string is safe for MySQL latin1 columns and latin1_swedish_ci comparisons.
     */
    public static function sanitize(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return $value;
        }

        $clean = strtr($value, self::REPLACEMENTS);

        // Fast path: pure ASCII is always valid in latin1 and utf8mb4
        if (preg_match('/^[\x00-\x7F]*$/', $clean) === 1) {
            return $clean;
        }

        if (function_exists('iconv')) {
            $latin1 = @iconv('UTF-8', 'ISO-8859-1//TRANSLIT//IGNORE', $clean);
            if ($latin1 !== false) {
                return mb_convert_encoding($latin1, 'UTF-8', 'ISO-8859-1');
            }
        }

        // Fallback: strip characters outside ISO-8859-1 range (U+0000..U+00FF)
        return preg_replace('/[^\x{0000}-\x{00FF}]/u', '', $clean) ?? $clean;
    }
}
