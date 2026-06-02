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

function scrapeCard(card) {
  const titleEl = card.querySelector('.w-full.font-bold.text-start');
  const title = titleEl ? titleEl.innerText.trim() : 'Unknown Title';

  const linkEl = card.querySelector('a[href^="/job/"]');
  const url = linkEl ? linkEl.href : '';

  const companyEl = card.querySelector('span.line-clamp-3.font-light > span.font-bold');
  const company = companyEl ? companyEl.innerText.trim() : 'Unknown Company';

  const locationEl = card.querySelector('.flex.items-center.space-x-1.rounded.text-xs.px-1.font-medium.border.bg-gray-50 .line-clamp-2');
  const location = locationEl ? locationEl.innerText.trim() : '';

  const salaryEl = card.querySelector('.border-green-600');
  const salary = salaryEl ? salaryEl.innerText.trim() : '';

  const yoeEl = card.querySelector('.text-violet-900');
  const yoe = yoeEl ? yoeEl.innerText.trim() : '';

  const workTypeEl = card.querySelector('.border-cyan-700');
  const workType = workTypeEl ? workTypeEl.innerText.trim() : '';

  const postedEl = card.querySelector('.absolute.top-2.right-2 span:last-child');
  const posted = postedEl ? postedEl.innerText.trim() : '';

  const skillsEls = card.querySelectorAll('.line-clamp-2.font-light');
  const skills = [];
  for (const el of skillsEls) {
    const text = el.innerText.trim();
    if (text && !text.includes('Provides') && !text.includes('Builds') && !text.includes('Produces') && !text.includes('Develops') && !text.includes('Designs') && !text.includes('Specialized') && !text.includes('Professional') && !text.includes('Federal') && !text.includes('Nation')) {
      skills.push(text);
    }
  }

  return {
    title,
    company,
    location,
    salary,
    yoe,
    workType,
    posted,
    skills: skills.join('; '),
    url
  };
}

async function scrapeAllJobs() {
  const allJobData = [];
  const processedUrls = new Set();
  let hasNextPage = true;
  let pageCount = 1;

  while (hasNextPage) {
    if (exportCancelled) throw new Error("Export cancelled");

    const jobCards = document.querySelectorAll('.relative.xl\\:z-10');

    for (const card of jobCards) {
      const internalNextBtn = card.querySelector('button svg path[d*="m8.25 4.5"]')?.closest('button');
      const dots = card.querySelectorAll('.rounded-full.w-1\\.5, .rounded-full.w-2');
      const totalJobsInCard = dots.length > 0 ? dots.length : 1;

      for (let i = 0; i < totalJobsInCard; i++) {
        const job = scrapeCard(card);
        if (job.url && !processedUrls.has(job.url)) {
          allJobData.push(job);
          processedUrls.add(job.url);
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
  const headers = ["Company", "Title", "Location", "Salary", "YOE", "Work Type", "Posted", "Skills", "URL"];
  const clean = (val) => `"${String(val).replace(/"/g, '""')}"`;
  const rows = data.map(row => [
    clean(row.company),
    clean(row.title),
    clean(row.location),
    clean(row.salary),
    clean(row.yoe),
    clean(row.workType),
    clean(row.posted),
    clean(row.skills),
    clean(row.url)
  ].join(','));
  return [headers.join(','), ...rows].join('\n');
}

function generateMarkdown(data) {
  const headers = ["Company", "Title", "Location", "Salary", "YOE", "Work Type"];
  const separator = headers.map(() => "---").join(" | ");
  const rows = data.map(row => {
    const title = `[${row.title}](${row.url})`;
    return `| ${row.company} | ${title} | ${row.location} | ${row.salary} | ${row.yoe} | ${row.workType} |`;
  });
  return `| ${headers.join(" | ")} |\n| ${separator} |\n${rows.join('\n')}`;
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
