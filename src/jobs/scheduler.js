const cron = require('node-cron');
const Website = require('../models/Website');
const Settings = require('../models/Settings');
const { fetchWebsite } = require('../utils/fetchWebsite');

let running = false;

function startScheduler() {
  cron.schedule('* * * * *', async () => {
    if (running) return;
    running = true;
    try {
      const interval = (await Settings.findOne())?.fetchInterval || Number(process.env.DEFAULT_FETCH_INTERVAL_MINUTES) || 15;
      const due = await Website.find({
        isActive: true,
        $or: [{ nextFetchAt: null }, { nextFetchAt: { $lte: new Date() } }],
      }).sort({ nextFetchAt: 1 }).limit(10);
      for (const website of due) {
        try {
          await fetchWebsite(website._id);
        } catch (error) {
          console.error(`Scheduled fetch failed for ${website.name}: ${error.message}`);
        }
      }
      if (due.length) {
        await Website.updateMany({ isActive: true, nextFetchAt: null }, {
          $set: { nextFetchAt: new Date(Date.now() + interval * 60 * 1000) },
        });
      }
    } catch (error) {
      console.error(`Scheduler cycle failed: ${error.message}`);
    } finally {
      running = false;
    }
  });
}

module.exports = startScheduler;
