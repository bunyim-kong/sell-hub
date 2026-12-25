<?php

namespace App\Support;

use DateTimeInterface;
use RuntimeException;
use XMLWriter;
use ZipArchive;

final class ExcelWorkbook
{
    private const SHEET_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

    private const DOCUMENT_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

    private const PACKAGE_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';

    /**
     * @param  array<string, array{headers: list<string>, widths: list<int>, timestamps?: list<int>, rows: iterable<list<string|int|float|DateTimeInterface|null>>}>  $sheets
     */
    public function write(string $path, array $sheets): void
    {
        $archive = new ZipArchive;
        if ($archive->open($path, ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('Could not create the Excel workbook.');
        }

        $worksheetFiles = [];
        try {
            $workbookSheets = $relationships = $worksheetTypes = '';
            foreach ($sheets as $title => $sheet) {
                $index = count($worksheetFiles) + 1;
                $worksheet = "worksheets/sheet{$index}.xml";
                $file = tempnam(sys_get_temp_dir(), 'sell-room-sheet-');
                if ($file === false) {
                    throw new RuntimeException('Could not create an Excel worksheet.');
                }

                $worksheetFiles[] = $file;
                $this->writeWorksheet($file, $sheet['headers'], $sheet['widths'], $sheet['rows'], $sheet['timestamps'] ?? []);
                if (! $archive->addFile($file, "xl/$worksheet")) {
                    throw new RuntimeException('Could not add a worksheet to the Excel workbook.');
                }

                $name = htmlspecialchars($title, ENT_QUOTES | ENT_XML1, 'UTF-8');
                $workbookSheets .= "<sheet name=\"$name\" sheetId=\"$index\" r:id=\"rId$index\"/>";
                $relationships .= $this->relationship("rId$index", 'worksheet', $worksheet);
                $worksheetTypes .= "<Override PartName=\"/xl/$worksheet\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>";
            }

            $this->addXml($archive, '[Content_Types].xml',
                '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                .'<Default Extension="xml" ContentType="application/xml"/>'
                .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
                .'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
                .$worksheetTypes.'</Types>');
            $this->addXml($archive, '_rels/.rels', '<Relationships xmlns="'.self::PACKAGE_REL.'">'
                .$this->relationship('rId1', 'officeDocument', 'xl/workbook.xml').'</Relationships>');
            $this->addXml($archive, 'xl/_rels/workbook.xml.rels', '<Relationships xmlns="'.self::PACKAGE_REL.'">'
                .$relationships.$this->relationship('rIdStyles', 'styles', 'styles.xml').'</Relationships>');
            $this->addXml($archive, 'xl/workbook.xml', '<workbook xmlns="'.self::SHEET_NS.'" xmlns:r="'.self::DOCUMENT_REL.'">'
                .'<bookViews><workbookView activeTab="0"/></bookViews><sheets>'.$workbookSheets.'</sheets></workbook>');
            $this->addXml($archive, 'xl/styles.xml', $this->styles());

            if (! $archive->close()) {
                throw new RuntimeException('Could not save the Excel workbook.');
            }
        } finally {
            unset($archive);
            foreach ($worksheetFiles as $file) {
                unlink($file);
            }
        }
    }

    private function writeWorksheet(string $path, array $headers, array $widths, iterable $rows, array $timestamps): void
    {
        $xml = new XMLWriter;
        if (! $xml->openUri($path)) {
            throw new RuntimeException('Could not open the Excel worksheet.');
        }

        $xml->startDocument('1.0', 'UTF-8');
        $xml->startElementNS(null, 'worksheet', self::SHEET_NS);
        $xml->writeRaw('<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>');
        $xml->startElement('cols');
        foreach ($widths as $index => $width) {
            $column = $index + 1;
            $xml->writeRaw("<col min=\"$column\" max=\"$column\" width=\"$width\" customWidth=\"1\"/>");
        }
        $xml->endElement();
        $xml->startElement('sheetData');
        $rowNumber = 1;
        $this->writeRow($xml, $rowNumber, $headers, $timestamps);
        foreach ($rows as $row) {
            if (++$rowNumber > 1_048_576) {
                throw new RuntimeException('This worksheet exceeds Excel’s row limit.');
            }
            $this->writeRow($xml, $rowNumber, $row, $timestamps);
        }
        $xml->endElement();
        if ($rowNumber > 1) {
            $xml->writeRaw('<autoFilter ref="A1:'.chr(64 + count($headers)).$rowNumber.'"/>');
        }
        $xml->endElement();
        $xml->endDocument();

        if ($xml->flush() === -1) {
            throw new RuntimeException('Could not save the Excel worksheet.');
        }
    }

    private function writeRow(XMLWriter $xml, int $rowNumber, array $row, array $timestamps): void
    {
        $xml->startElement('row');
        $xml->writeAttribute('r', (string) $rowNumber);
        foreach ($row as $index => $value) {
            $xml->startElement('c');
            $xml->writeAttribute('r', chr(65 + $index).$rowNumber);
            if ($value instanceof DateTimeInterface) {
                $xml->writeAttribute('s', in_array($index, $timestamps, true) ? '4' : '3');
                // Excel dates use the local clock reading with no embedded timezone.
                $localSeconds = $value->getTimestamp() + $value->getOffset();
                $xml->writeElement('v', (string) (25569 + $localSeconds / 86400));
            } elseif (is_int($value) || is_float($value)) {
                $xml->writeAttribute('s', is_float($value) ? '2' : '5');
                $xml->writeElement('v', (string) $value);
            } else {
                if ($rowNumber === 1) {
                    $xml->writeAttribute('s', '1');
                }
                $xml->writeAttribute('t', 'inlineStr');
                $xml->startElement('is');
                $xml->startElement('t');
                $xml->writeAttribute('xml:space', 'preserve');
                $xml->text(preg_replace('/[^\x{9}\x{A}\x{D}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}\x{10000}-\x{10FFFF}]/u', '', $value ?? '') ?? '');
                $xml->endElement();
                $xml->endElement();
            }
            $xml->endElement();
        }
        $xml->endElement();
    }

    private function addXml(ZipArchive $archive, string $name, string $xml): void
    {
        if (! $archive->addFromString($name, '<?xml version="1.0" encoding="UTF-8"?>'.$xml)) {
            throw new RuntimeException('Could not write Excel workbook metadata.');
        }
    }

    private function relationship(string $id, string $type, string $target): string
    {
        return "<Relationship Id=\"$id\" Type=\"".self::DOCUMENT_REL."/$type\" Target=\"$target\"/>";
    }

    private function styles(): string
    {
        return <<<'XML'
            <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
              <numFmts count="3">
                <numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/>
                <numFmt numFmtId="165" formatCode="yyyy-mm-dd"/>
                <numFmt numFmtId="166" formatCode="yyyy-mm-dd hh:mm:ss"/>
              </numFmts>
              <fonts count="2">
                <font><sz val="11"/><name val="Calibri"/></font>
                <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
              </fonts>
              <fills count="3">
                <fill><patternFill patternType="none"/></fill>
                <fill><patternFill patternType="gray125"/></fill>
                <fill><patternFill patternType="solid"><fgColor rgb="FF253B53"/><bgColor indexed="64"/></patternFill></fill>
              </fills>
              <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
              <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
              <cellXfs count="6">
                <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
                <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
                <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
                <xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
                <xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
                <xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
              </cellXfs>
              <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
            </styleSheet>
            XML;
    }
}
