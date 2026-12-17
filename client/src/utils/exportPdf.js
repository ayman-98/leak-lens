import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDuration, formatTimestamp } from './format.js';

/**
 * Generates and downloads a structured PDF security report for a LeakLens scan result.
 */
export function exportScanToPdf(scanResult) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setTextColor(16, 185, 129);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('LeakLens Secret Scan Report', 40, 38);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Scan ID: ${scanResult.scanId}`, 40, 58);
  doc.text(`Generated: ${formatTimestamp(scanResult.createdAt)}`, 40, 73);

  // Risk & Summary Section
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Executive Summary', 40, 118);

  const {
    stats,
    findings,
    source,
    projectName,
    riskScore,
    grade,
    dependencyScan,
    scanHistory,
    commitsScanned,
    historyTruncated,
  } = scanResult;

  const depFindings = dependencyScan?.findings || [];
  const projectLabel = projectName || source.name;

  autoTable(doc, {
    startY: 128,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [248, 250, 252] },
    styles: { fontSize: 9, cellPadding: 6 },
    head: [
      scanHistory
        ? ['Project / Source', 'Risk Score', 'Grade', 'Files', 'Commits', 'Deps Vulns', 'Duration']
        : ['Project / Source', 'Risk Score', 'Grade', 'Files Scanned', 'Deps Vulns', 'Duration'],
    ],
    body: [
      scanHistory
        ? [
            `${source.type.toUpperCase()}: ${projectLabel}`,
            `${riskScore} / 100`,
            grade,
            `${stats.filesScanned} (${stats.filesSkipped} skip)`,
            `${commitsScanned || 0}${historyTruncated ? ' (trunc.)' : ''}`,
            String(depFindings.length),
            formatDuration(stats.durationMs),
          ]
        : [
            `${source.type.toUpperCase()}: ${projectLabel}`,
            `${riskScore} / 100`,
            grade,
            `${stats.filesScanned} (${stats.filesSkipped} skipped)`,
            String(depFindings.length),
            formatDuration(stats.durationMs),
          ],
    ],
  });

  const severityStartY = doc.lastAutoTable.finalY + 16;
  autoTable(doc, {
    startY: severityStartY,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [248, 250, 252] },
    styles: { fontSize: 9.5, cellPadding: 6, halign: 'center' },
    head: [['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'Total Findings']],
    body: [
      [
        String(stats.countsBySeverity?.CRITICAL || 0),
        String(stats.countsBySeverity?.HIGH || 0),
        String(stats.countsBySeverity?.MEDIUM || 0),
        String(stats.countsBySeverity?.LOW || 0),
        String(findings.length),
      ],
    ],
  });

  let cursorY = doc.lastAutoTable.finalY + 24;

  if (findings.length === 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(5, 150, 105);
    doc.text('No leaked secrets detected.', 40, cursorY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Note: Automated pattern and entropy scanners reduce risk but cannot guarantee 100% detection.',
      40,
      cursorY + 18
    );
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(`Findings (${findings.length})`, 40, cursorY);

    autoTable(doc, {
      startY: cursorY + 10,
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: [248, 250, 252] },
      styles: { fontSize: 8, cellPadding: 5, overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 58, fontStyle: 'bold' },
        1: { cellWidth: 58 },
        2: { cellWidth: 96 },
        3: { cellWidth: 118 },
        4: { cellWidth: 58, font: 'courier' },
        5: { cellWidth: 127, font: 'courier' },
      },
      head: [['Severity', 'Status', 'Rule', 'File : Line', 'Commit', 'Masked Secret']],
      body: findings.map((f) => [
        f.inTestFile ? `${f.severity} (Test)` : f.severity,
        f.status === 'history-only' ? 'History-only' : 'Current',
        f.ruleName,
        `${f.file}:${f.line}`,
        f.lastSeenCommit?.hash
          ? `${f.lastSeenCommit.hash} (${f.occurrences || 1}x)`
          : f.commit?.hash || '—',
        f.maskedSecret,
      ]),
    });

    // Unique Remediation Summary
    const uniqueByKey = new Map();
    for (const f of findings) {
      const key = `${f.ruleId}:${f.status || 'current'}`;
      if (!uniqueByKey.has(key)) {
        uniqueByKey.set(key, f);
      }
    }

    const remStartY = doc.lastAutoTable.finalY + 24;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text('Remediation Summary', 40, remStartY);

    autoTable(doc, {
      startY: remStartY + 10,
      theme: 'grid',
      headStyles: { fillColor: [6, 95, 70], textColor: [248, 250, 252] },
      styles: { fontSize: 8.5, cellPadding: 6, overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 130, fontStyle: 'bold' },
        1: { cellWidth: 385 },
      },
      head: [['Secret Type', 'Actionable Fix Steps']],
      body: Array.from(uniqueByKey.values()).map((f) => [
        f.status === 'history-only' ? `${f.ruleName} (In Git History)` : f.ruleName,
        `${f.remediation.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}\nDocs: ${f.remediation.docsUrl}`,
      ]),
    });
  }

  if (dependencyScan?.enabled) {
    const depStartY = (doc.lastAutoTable?.finalY || cursorY + 40) + 24;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(`Dependency Vulnerabilities (${depFindings.length})`, 40, depStartY);

    if (dependencyScan.error) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(180, 83, 9);
      doc.text(dependencyScan.error, 40, depStartY + 18, { maxWidth: pageWidth - 80 });
    } else if (depFindings.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(5, 150, 105);
      doc.text(
        `No known vulnerable packages reported across ${dependencyScan.packagesChecked || 0} checked packages.`,
        40,
        depStartY + 18
      );
    } else {
      autoTable(doc, {
        startY: depStartY + 10,
        theme: 'striped',
        headStyles: { fillColor: [15, 23, 42], textColor: [248, 250, 252] },
        styles: { fontSize: 8, cellPadding: 5, overflow: 'linebreak' },
        head: [['Severity', 'Package', 'Installed', 'Advisory ID', 'Recommended Safe Version', 'Manifest']],
        body: depFindings.map((dep) => [
          dep.severity,
          `${dep.packageName} (${dep.ecosystem})`,
          dep.installedVersion,
          dep.advisoryId,
          dep.fixedVersion ? `Upgrade to ${dep.fixedVersion}` : 'No fix listed (see OSV)',
          dep.manifestFile,
        ]),
      });
    }
  }

  const safeId = (scanResult.scanId || 'report').slice(0, 8);
  doc.save(`leaklens-report-${safeId}.pdf`);
}
