module.exports = (req, res) => {
  const { id } = req.query;
  const submissions = [
    {
      id: 'ST-9482',
      date: '2026-10-24',
      status: 'Reviewed',
      reviewer: 'Sarah Jensen · Senior Visual Specialist',
      triageCategory: 'Routine Visual Log · Periodic Check-In',
      notes: 'Submitted snapshots show even edges and uniform color tone across all angles. Recommended for periodic timeline tracking.'
    },
    {
      id: 'ST-9501',
      date: '2026-10-25',
      status: 'In Review',
      reviewer: 'Michael Chang · Visual Review Specialist',
      triageCategory: 'Priority Visual Review',
      notes: 'Currently moving through our 5-point visual checklist and angle comparison.'
    }
  ];

  const found = submissions.find(s => s.id.toUpperCase() === (id || '').toUpperCase());
  if (found) {
    return res.status(200).json({ success: true, data: found });
  } else {
    if (/^ST-\d{4}$/i.test(id)) {
      return res.status(200).json({
        success: true,
        data: {
          id: id.toUpperCase(),
          date: '2026-10-26',
          status: 'In Review',
          reviewer: 'Skin Triage Visual Review Team',
          triageCategory: 'Active Visual Review',
          notes: 'Snapshots received and encrypted. Our visual review team is organizing your 5-point engagement summary.'
        }
      });
    }
    return res.status(404).json({ success: false, message: 'No check-in found with this Request ID.' });
  }
};
