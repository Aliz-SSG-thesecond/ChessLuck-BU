const Message = require("../models/Message");
const User = require("../models/User");
const logger = require("../logger");
const { getUserStatus } = require("../middlewares/authMiddleware");
const { areFriends } = require("./friendsController");
const { chatTextSchema } = require("../validation/schemas");

const GENERIC = "Something went wrong. Please try again.";

exports.SendMessage = async (req, res) => {
  try {
    const friends = await areFriends(req.user._id, req.params.id);
    if (!friends) return res.status(403).json({ error: "Not friends" });

    const parsed = chatTextSchema.validate(req.body.message);
    if (parsed.error) return res.status(400).json({ error: "Message must be 1 to 500 characters." });

    const message = await Message.create({
      sender: req.user._id,
      receiver: req.params.id,
      text: parsed.value,
      time: new Date(),
    });
    return res.status(200).json({ success: true, message });
  } catch (err) {
    logger.error({ err }, "send message failed");
    return res.status(500).json({ error: GENERIC });
  }
};

exports.GetMessage = async (req, res) => {
  try {
    const friends = await areFriends(req.user._id, req.params.id);
    if (!friends) {
      req.flash("err_msg", "You can only message friends.");
      return res.redirect("/friends");
    }

    const user = await User.findById(req.user._id).populate(
      "friends",
      "username email lastActive status"
    );
    const friendsWithStatus = user.friends.map((friend) => ({
      ...friend.toObject(),
      status: getUserStatus(friend),
    }));
    const receiver = friendsWithStatus.find((friend) => String(friend._id) === String(req.params.id));
    const messages = await Message.find({
      gameId: { $exists: false },
      $or: [
        { sender: user._id, receiver: req.params.id },
        { sender: req.params.id, receiver: user._id },
      ],
    }).sort({ time: 1 });

    return res.render("chat", {
      currentUser: user,
      friend: receiver,
      messages,
      friends: friendsWithStatus,
    });
  } catch (err) {
    logger.error({ err }, "get messages failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/friends");
  }
};
