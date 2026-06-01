let exportCancelled = false;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "export") {
    exportCancelled = false;
    handleExport(request.format).then(count => {
      sendResponse({ success: true, count });
    }).catch(err => {
      sendResponse({ success: false, error: err.message });
    });
    return true;
  }
  if (request.action === "cancel") {
    exportCancelled = true;
    sendResponse({ success: true });
  }
});

async function scrapeAllJobs() {
  const allJobData = [];
  const processedUrls = new Set();
  let hasNextPage = true;
  let pageCount = 1;

  while (hasNextPage) {
    if (exportCancelled) throw new Error("Export cancelled");

    const jobCards = document.querySelectorAll('.relative.xl\\:z-10');

    for (const card of jobCards) {
      const companyEl = Array.from(card.querySelectorAll('span.font-bold'))
        .find(el => el.nextSibling && el.nextSibling.textContent.includes(':'));
      const companyName = companyEl ? companyEl.innerText.trim() : 'Unknown Company';

      const internalNextBtn = card.querySelector('button svg path[d*="m8.25 4.5"]')?.closest('button');
      const dots = card.querySelectorAll('.rounded-full.w-1\\.5, .rounded-full.w-2');
      const totalJobsInCard = dots.length > 0 ? dots.length : 1;

      for (let i = 0; i < totalJobsInCard; i++) {
        const titleEl = card.querySelector('.font-bold.text-start.line-clamp-2');
        const linkEl = card.querySelector('a[href^="/job/"]');
        const url = linkEl ? linkEl.href : '';

        if (url && !processedUrls.has(url)) {
          allJobData.push({
            company: companyName,
            title: titleEl ? titleEl.innerText.trim() : 'Unknown Title',
            url: url
          });
          processedUrls.add(url);
        }

        if (internalNextBtn && !internalNextBtn.disabled && i < totalJobsInCard - 1) {
          internalNextBtn.click();
          await new Promise(r => setTimeout(r, 200));
        }
      }
    }

    const nextPageButton = document.querySelector('a[aria-label="Next page"]');

    if (nextPageButton) {
      nextPageButton.click();
      pageCount++;
      await new Promise(r => setTimeout(r, 2500));
    } else {
      hasNextPage = false;
    }
  }

  if (allJobData.length === 0) {
    throw new Error("No data found to export.");
  }

  return allJobData;
}

function generateCSV(data) {
  const headers = ["Company", "Title", "URL"];
  const clean = (val) => `"${String(val).replace(/"/g, '""')}"`;
  const rows = data.map(row => [clean(row.company), clean(row.title), clean(row.url)].join(','));
  return [headers.join(','), ...rows].join('\n');
}

function generateMarkdown(data) {
  const rows = data.map((row, i) => {
    const title = `[${row.title}](${row.url})`;
    if (i === 0) {
      return `| ${row.company} | ${title} |\n| --- | --- |`;
    }
    return `| ${row.company} | ${title} |`;
  });
  return rows.join('\n');
}

function download(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function handleExport(format) {
  const data = await scrapeAllJobs();

  if (format === "csv") {
    const csv = generateCSV(data);
    download(csv, `hiring_cafe_total_${data.length}_jobs.csv`, 'text/csv;charset=utf-8;');
  } else if (format === "markdown") {
    const md = generateMarkdown(data);
    download(md, `hiring_cafe_total_${data.length}_jobs.md`, 'text/markdown;charset=utf-8;');
  } else if (format === "clipboard") {
    const md = generateMarkdown(data);
    const textarea = document.createElement("textarea");
    textarea.value = md;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }

  return data.length;
}
