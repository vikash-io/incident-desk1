const service = require("../services/incident.service");

const list = async (req, res) => {
  res.json({ success: true, data: await service.list(req.valid.query, req.user) });
};

const getOne = async (req, res) => {
  res.json({ success: true, data: await service.getById(req.params.id, req.user) });
};

const create = async (req, res) => {
  res.status(201).json({ success: true, data: await service.create(req.valid.body, req.user) });
};

const update = async (req, res) => {
  res.json({ success: true, data: await service.update(req.params.id, req.valid.body, req.user) });
};

const transition = async (req, res) => {
  res.json({ success: true, data: await service.transition(req.params.id, req.valid.body, req.user) });
};

const assign = async (req, res) => {
  res.json({ success: true, data: await service.assign(req.params.id, req.valid.body.assigneeId, req.user) });
};

const addNote = async (req, res) => {
  res.status(201).json({ success: true, data: await service.addNote(req.params.id, req.valid.body.message, req.user) });
};

const remove = async (req, res) => {
  await service.remove(req.params.id);
  res.json({ success: true, data: null });
};

module.exports = { list, getOne, create, update, transition, assign, addNote, remove };
