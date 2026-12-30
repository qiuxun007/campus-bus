param(
  [string]$DocxPath = 'C:\Users\30392\Desktop\web期末\校车接送任务管理系统-实验报告.docx',
  [string]$PdfPath  = 'C:\Users\30392\Desktop\web期末\docs\校车接送任务管理系统-实验报告.pdf',
  [string]$MapPath  = 'C:\Users\30392\Desktop\web期末\tools\report\pagemap.json',
  [string]$StatPath = 'C:\Users\30392\Desktop\web期末\tools\report\stats.json'
)
$ErrorActionPreference = 'Stop'

# 本机 Microsoft Word 的 COM 打开文档会报“Word 未能引发事件”，
# 这里用 WPS 文字（KWps.Application）更新同一个 Word TOC 域并导出 PDF。
$wps = New-Object -ComObject KWps.Application
# 某些子进程环境下的 WPS 版本不暴露 Visible/DisplayAlerts，不设置也能完成域更新
try { $wps.Visible = $false } catch { }
try { $wps.DisplayAlerts = 0 } catch { }
$doc = $wps.Documents.Open($DocxPath, $false, $false)
$doc.Fields.Update() | Out-Null
if ($doc.TablesOfContents.Count -gt 0) { $doc.TablesOfContents.Item(1).Update() }
$doc.Repaginate()
$doc.Fields.Update() | Out-Null
if ($doc.TablesOfContents.Count -gt 0) { $doc.TablesOfContents.Item(1).Update() }
$doc.Repaginate()
$doc.Save()

$rows = @()
$paraCount = $doc.Paragraphs.Count
for ($i = 1; $i -le $paraCount; $i++) {
  $p = $doc.Paragraphs.Item($i)
  $lvl = [int]$p.OutlineLevel
  if ($lvl -ge 1 -and $lvl -le 3) {
    $txt = ($p.Range.Text -replace "[\r\n\f\t]", '').Trim()
    if ($txt.Length -gt 0) {
      $pg = [int]$p.Range.Information(3)
      $rows += [pscustomobject]@{ level = $lvl; page = $pg; text = $txt }
    }
  }
}
$rows | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 $MapPath

$stat = [pscustomobject]@{
  pages = [int]$doc.ComputeStatistics(2)
  words = [int]$doc.ComputeStatistics(0)
  chars = [int]$doc.ComputeStatistics(3)
  paragraphs = [int]$doc.Paragraphs.Count
  tocCount = [int]$doc.TablesOfContents.Count
  tocText = if ($doc.TablesOfContents.Count -gt 0) { $doc.TablesOfContents.Item(1).Range.Text } else { '' }
}
$stat | ConvertTo-Json -Depth 3 | Set-Content -Encoding UTF8 $StatPath

# 17 = wdFormatPDF；直接导出到交付目录
$doc.ExportAsFixedFormat($PdfPath, 17)
$doc.Close($false)
try { $wps.Quit() } catch { }
[System.Runtime.InteropServices.Marshal]::ReleaseComObject($wps) | Out-Null
Write-Output ("pages=" + $stat.pages + " headings=" + $rows.Count + " tocCount=" + $stat.tocCount)
