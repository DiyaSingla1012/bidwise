const express = require("express");
const router = express.Router();
const ServiceRequest = require("../models/ServiceRequest");
const auth = require("../middleware/auth");

// Create a new service request (seeker)
router.post("/", auth, async (req, res) => {
  try {
    if (req.user.role !== "seeker") return res.status(403).json({ message: "Only seekers can post requests" });
    const { title, description, budget, deadline, address, phone, extraDetails } = req.body;
    const srv = await ServiceRequest.create({ address, phone, extraDetails,
      title, description, budget, deadline, seeker: req.user._id
    });
    return res.json({ message: "Service posted", service: srv });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

// Get all open services
router.get("/", auth, async (req, res) => {
  try {
    const services = await ServiceRequest.find().populate("seeker", "name email").sort({ createdAt: -1 });
    res.json(services);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get services posted by current seeker
router.get("/my", auth, async (req, res) => {
  try {
    const services = await ServiceRequest.find({ seeker: req.user._id }).sort({ createdAt: -1 });
    res.json(services);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single service
router.get("/:id", auth, async (req, res) => {
  try {
    const service = await ServiceRequest.findById(req.params.id).populate("seeker", "name email");
    if (!service) return res.status(404).json({ message: "Not found" });
    res.json(service);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});



// Update satisfaction (seeker marks if satisfied). Body: { satisfaction: true/false }
router.patch("/:id/satisfaction", auth, async (req, res) => {
  try {
    const { satisfaction } = req.body;
    const service = await ServiceRequest.findById(req.params.id);
    if (!service) return res.status(404).json({ message: "Service not found" });
    if (!service.seeker.equals(req.user._id)) return res.status(403).json({ message: "Only the seeker who posted can update satisfaction" });

    service.satisfaction = typeof satisfaction === "boolean" ? satisfaction : service.satisfaction;
    if (typeof satisfaction === "boolean") {
      service.status = "closed";
    }
    await service.save();

    // find accepted bid/company to notify
    const Bid = require("../models/Bid");
    const acceptedBid = await Bid.findOne({ service: service._id, accepted: true }).populate("company", "name");
    if (acceptedBid) {
      const Notification = require("../models/Notification");
      await Notification.create({
        user: acceptedBid.company._id,
        message: `${req.user.name} marked service "${service.title}" as ${service.satisfaction ? "satisfied" : "not satisfied"}.`,
        link: `/services/${service._id}`
      });
    }

    res.json({ message: "Satisfaction updated", service });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});


module.exports = router;