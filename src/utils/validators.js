export function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function validateBusinessRules(tableName, row, data, existingId = null) {
  if (tableName === "Facility") {
    if (timeToMinutes(row.closing_time) <= timeToMinutes(row.opening_time)) {
      throw new Error("Facility closing_time must be after opening_time.");
    }
  }

  if (tableName === "Member_Membership" && row.expiry_date < row.joining_date) {
    throw new Error("Membership expiry_date cannot be earlier than joining_date.");
  }

  if (tableName === "Tournament" && row.end_date < row.start_date) {
    throw new Error("Tournament end_date cannot be earlier than start_date.");
  }

  if (tableName === "Training_Session") {
    const startMin = timeToMinutes(row.session_time);
    const endMin = startMin + Number(row.duration);
    const facility = (data.Facility || []).find((f) => f.facility_id === row.facility_id);

    if (facility) {
      const openMin = timeToMinutes(facility.opening_time);
      const closeMin = timeToMinutes(facility.closing_time);
      if (startMin < openMin || endMin > closeMin) {
        throw new Error(
          `${facility.facility_name} is open ${facility.opening_time}–${facility.closing_time}. Session falls outside operating hours.`
        );
      }
    }

    const conflict = (data.Training_Session || []).find((s) => {
      if (s.session_id === existingId || s.session_date !== row.session_date) return false;
      const sStart = timeToMinutes(s.session_time);
      const sEnd = sStart + Number(s.duration);
      const overlaps = startMin < sEnd && sStart < endMin;
      return overlaps && (s.facility_id === row.facility_id || s.coach_id === row.coach_id);
    });

    if (conflict) {
      const reason = conflict.facility_id === row.facility_id ? "facility" : "coach";
      throw new Error(
        `Schedule conflict: ${reason} is already booked on ${conflict.session_date} at ${conflict.session_time} (Session #${conflict.session_id}).`
      );
    }
  }

  if (tableName === "Session_Enrollment" && row.status === "Enrolled") {
    const dup = (data.Session_Enrollment || []).some(
      (e) =>
        e.enrollment_id !== existingId &&
        e.session_id === row.session_id &&
        e.member_id === row.member_id &&
        e.status === "Enrolled"
    );
    if (dup) {
      throw new Error("This member is already enrolled in the selected Training_Session.");
    }

    const session = (data.Training_Session || []).find((s) => s.session_id === row.session_id);
    const facility = session ? (data.Facility || []).find((f) => f.facility_id === session.facility_id) : null;
    if (facility) {
      const enrolledCount = (data.Session_Enrollment || []).filter(
        (e) => e.enrollment_id !== existingId && e.session_id === row.session_id && e.status === "Enrolled"
      ).length;
      if (enrolledCount >= Number(facility.capacity)) {
        throw new Error(
          `Session #${row.session_id} is at full capacity (${enrolledCount}/${facility.capacity} at ${facility.facility_name}).`
        );
      }
    }
  }
}

export function validateAndNormalizeRow(tableName, body, data, schema, existingId = null) {
  const def = schema[tableName];
  if (!def) {
    throw new Error(`Unknown table "${tableName}".`);
  }
  const rows = data[tableName] || [];
  const existingRow = existingId !== null ? rows.find((r) => r[def.pk] === existingId) : null;
  const output = existingRow ? { ...existingRow } : {};

  for (const field of def.fields) {
    const hasIncoming = Object.prototype.hasOwnProperty.call(body, field.name);
    let val = hasIncoming ? body[field.name] : existingRow ? existingRow[field.name] : field.default;

    if (val === undefined || val === null || String(val).trim() === "") {
      if (field.required) {
        throw new Error(`${field.name} is required (NOT NULL constraint).`);
      }
      output[field.name] = null;
      continue;
    }

    if (field.type === "int" || field.type === "fk") {
      const num = Number(val);
      if (!Number.isInteger(num)) {
        throw new Error(`${field.name} must be a whole number.`);
      }
      if (field.min !== undefined && num < field.min) {
        throw new Error(`${field.name} must be >= ${field.min} (CHECK constraint).`);
      }
      if (field.type === "fk") {
        const refDef = schema[field.refTable];
        const exists = (data[field.refTable] || []).some((r) => r[refDef.pk] === num);
        if (!exists) {
          throw new Error(`Invalid ${field.name}: referenced ${field.refTable} ID ${num} does not exist.`);
        }
      }
      val = num;
    } else if (field.type === "decimal") {
      const num = Number(val);
      if (!Number.isFinite(num)) {
        throw new Error(`${field.name} must be a valid decimal number.`);
      }
      if (field.min !== undefined && num < field.min) {
        throw new Error(`${field.name} must be >= ${field.min} (CHECK constraint).`);
      }
      val = Number(num.toFixed(2));
    } else {
      val = String(val).trim();
      if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        throw new Error(`${field.name} must be a valid email address.`);
      }
      if (field.max && val.length > field.max) {
        throw new Error(`${field.name} exceeds max length of ${field.max}.`);
      }
    }

    if (field.unique && val !== null) {
      const duplicate = rows.some(
        (r) =>
          r[def.pk] !== existingId &&
          r[field.name] !== null &&
          String(r[field.name]).toLowerCase() === String(val).toLowerCase()
      );
      if (duplicate) {
        throw new Error(`${field.name} "${val}" already exists (UNIQUE constraint).`);
      }
    }

    output[field.name] = val;
  }

  validateBusinessRules(tableName, output, data, existingId);
  return output;
}

export function findReferencingChild(tableName, id, data, schema) {
  for (const [childTable, childDef] of Object.entries(schema)) {
    const fkFields = childDef.fields.filter((f) => f.type === "fk" && f.refTable === tableName);
    if (!fkFields.length) continue;

    for (const row of data[childTable] || []) {
      for (const fk of fkFields) {
        if (row[fk.name] === id) {
          return { childTable, childPk: row[childDef.pk] };
        }
      }
    }
  }
  return null;
}

export function syncLinkedPayment(paymentRow, data) {
  if (paymentRow.payment_status !== "Paid") return null;

  const pendingSub = (data.Member_Membership || []).find(
    (m) =>
      m.member_id === paymentRow.member_id &&
      m.status === "Pending" &&
      Number(m.amount) === Number(paymentRow.amount)
  );
  if (pendingSub) {
    pendingSub.status = "Active";
    return `Activated Member_Membership #${pendingSub.record_id}`;
  }

  const pendingEnroll = (data.Session_Enrollment || []).find(
    (e) =>
      e.member_id === paymentRow.member_id &&
      e.payment_status === "Pending" &&
      Number(e.fee) === Number(paymentRow.amount)
  );
  if (pendingEnroll) {
    pendingEnroll.payment_status = "Paid";
    return `Settled Session_Enrollment #${pendingEnroll.enrollment_id}`;
  }

  const pendingTourney = (data.Tournament_Registration || []).find(
    (t) => t.member_id === paymentRow.member_id && t.payment_status === "Pending"
  );
  if (pendingTourney) {
    const tournament = (data.Tournament || []).find((tr) => tr.tournament_id === pendingTourney.tournament_id);
    if (tournament && Number(tournament.entry_fee) === Number(paymentRow.amount)) {
      pendingTourney.payment_status = "Paid";
      return `Settled Tournament_Registration #${pendingTourney.registration_id}`;
    }
  }

  return null;
}
