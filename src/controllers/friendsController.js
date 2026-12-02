const mongoose = require("mongoose");
const User = require("../models/User");
const FriendRequest = require("../models/FriendRequest");
const logger = require("../logger");
const escapeRegex = require("../utils/escapeRegex");
const { getUserStatus } = require("../middlewares/authMiddleware");

const GENERIC = "Something went wrong. Please try again.";

function idList(ids) {
  return new Set((ids || []).map((id) => String(id)));
}

async function friendPageData(userId) {
  const user = await User.findById(userId).populate("friends", "username email lastActive status");
  const friends = user.friends.map((friend) => ({
    ...friend.toObject(),
    status: getUserStatus(friend),
  }));
  const incoming = await FriendRequest.find({ to: userId, status: "pending" }).populate(
    "from",
    "username email"
  );
  const outgoing = await FriendRequest.find({ from: userId, status: "pending" }).populate(
    "to",
    "username email"
  );
  return { user, friends, incoming, outgoing };
}

exports.ShowFriendsList = async (req, res) => {
  try {
    const data = await friendPageData(req.user._id);
    return res.render("friends", {
      friends: data.friends,
      searchResults: null,
      currentUser: data.user,
      incoming: data.incoming,
      outgoing: data.outgoing,
      friendIds: idList(data.user.friends.map((friend) => friend._id)),
    });
  } catch (err) {
    logger.error({ err }, "friends list failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/");
  }
};

exports.AddFriend = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || String(req.params.id) === String(req.user._id)) {
      req.flash("err_msg", "User not found.");
      return res.redirect("/friends");
    }

    const [user, friend] = await Promise.all([
      User.findById(req.user._id),
      User.findById(req.params.id),
    ]);
    if (!friend) {
      req.flash("err_msg", "User not found.");
      return res.redirect("/friends");
    }
    if (user.friends.some((id) => String(id) === String(friend._id))) {
      req.flash("err_msg", "Already friends.");
      return res.redirect("/friends");
    }

    const reverse = await FriendRequest.findOne({
      from: friend._id,
      to: user._id,
      status: "pending",
    });
    if (reverse) {
      reverse.status = "accepted";
      await reverse.save();
      user.friends.push(friend._id);
      friend.friends.push(user._id);
      await user.save();
      await friend.save();
      req.flash("success_msg", "Friend request accepted.");
      return res.redirect("/friends");
    }

    await FriendRequest.updateOne(
      { from: user._id, to: friend._id },
      { $setOnInsert: { from: user._id, to: friend._id, status: "pending" } },
      { upsert: true }
    );
    req.flash("success_msg", "Friend request sent.");
    return res.redirect("/friends");
  } catch (err) {
    logger.error({ err }, "add friend failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/friends");
  }
};

exports.AcceptFriend = async (req, res) => {
  try {
    const request = await FriendRequest.findOne({
      _id: req.params.id,
      to: req.user._id,
      status: "pending",
    });
    if (!request) {
      req.flash("err_msg", "Request not found.");
      return res.redirect("/friends");
    }
    request.status = "accepted";
    await request.save();
    await User.updateOne({ _id: request.from }, { $addToSet: { friends: request.to } });
    await User.updateOne({ _id: request.to }, { $addToSet: { friends: request.from } });
    req.flash("success_msg", "Friend added.");
    return res.redirect("/friends");
  } catch (err) {
    logger.error({ err }, "accept friend failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/friends");
  }
};

exports.DeclineFriend = async (req, res) => {
  try {
    await FriendRequest.updateOne(
      { _id: req.params.id, to: req.user._id, status: "pending" },
      { $set: { status: "declined" } }
    );
    req.flash("success_msg", "Request declined.");
    return res.redirect("/friends");
  } catch (err) {
    logger.error({ err }, "decline friend failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/friends");
  }
};

exports.CancelFriend = async (req, res) => {
  try {
    await FriendRequest.deleteOne({ _id: req.params.id, from: req.user._id, status: "pending" });
    req.flash("success_msg", "Request cancelled.");
    return res.redirect("/friends");
  } catch (err) {
    logger.error({ err }, "cancel friend failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/friends");
  }
};

exports.RemoveFriend = async (req, res) => {
  try {
    const otherId = req.params.id;
    await User.updateOne({ _id: req.user._id }, { $pull: { friends: otherId } });
    await User.updateOne({ _id: otherId }, { $pull: { friends: req.user._id } });
    req.flash("success_msg", "Friend removed.");
    return res.redirect("/friends");
  } catch (err) {
    logger.error({ err }, "remove friend failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/friends");
  }
};

exports.SearchUsers = async (req, res) => {
  try {
    const query = (req.query.q || "").trim();
    if (!query) {
      req.flash("err_msg", "Please enter a search term.");
      return res.redirect("/friends");
    }

    const data = await friendPageData(req.user._id);
    const users = await User.find({
      username: { $regex: escapeRegex(query), $options: "i" },
      _id: { $ne: req.user._id },
    })
      .select("username email")
      .limit(20);

    return res.render("friends", {
      friends: data.friends,
      searchResults: users,
      currentUser: data.user,
      incoming: data.incoming,
      outgoing: data.outgoing,
      friendIds: idList(data.user.friends.map((friend) => friend._id)),
    });
  } catch (err) {
    logger.error({ err }, "search users failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/friends");
  }
};

exports.areFriends = async (userId, otherId) => {
  if (!mongoose.isValidObjectId(otherId)) return false;
  const user = await User.findById(userId).select("friends");
  if (!user) return false;
  return user.friends.some((id) => String(id) === String(otherId));
};
