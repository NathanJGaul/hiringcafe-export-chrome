async function exportAllJobsToCSV() {
    const allJobData = [];
    const processedUrls = new Set();
    let hasNextPage = true;
    let pageCount = 1;

    while (hasNextPage) {
        const jobCards = document.querySelectorAll('.relative.xl\\:z-10');
        console.log(`Processing Page ${pageCount}: ${jobCards.length} cards found...`);

        for (const card of jobCards) {
            // Company Name Logic
            const companyEl = Array.from(card.querySelectorAll('span.font-bold'))
                .find(el => el.nextSibling && el.nextSibling.textContent.includes(':'));
            const companyName = companyEl ? companyEl.innerText.trim() : 'Unknown Company';

            // Internal Card Pagination (if one card has multiple jobs)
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

        // --- GLOBAL PAGINATION LOGIC ---
        const nextPageButton = document.querySelector('a[aria-label="Next page"]');
        
        if (nextPageButton) {
            console.log("Navigating to next page...");
            nextPageButton.click();
            pageCount++;
            // Wait for the new set of cards to load
            await new Promise(r => setTimeout(r, 2500)); 
            
            // Optional: Limit pages to prevent infinite loops during testing
            // if (pageCount > 5) hasNextPage = false;
        } else {
            console.log("No more pages found.");
            hasNextPage = false;
        }
    }

    // Export to CSV Logic
    if (allJobData.length === 0) {
        console.error("No data found to export.");
        return;
    }

    const headers = ["Company", "Title", "URL"];
    const csvRows = [
        headers.join(','),
        ...allJobData.map(row => {
            const clean = (val) => `"${String(val).replace(/"/g, '""')}"`;
            return [clean(row.company), clean(row.title), clean(row.url)].join(',');
        })
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `hiring_cafe_total_${allJobData.length}_jobs.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    console.log(`Successfully exported ${allJobData.length} listings.`);
}

exportAllJobsToCSV();