import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {startServer} from './server-helper.js';

describe('Booking API characterization (pre-refactor)', () => {
  let server;
  before(async () => {
    server = await startServer();
  });
  after(async () => {
    await server.stop();
  });

  const post = (body) => server.api('/api/bookings', {method: 'POST', body: JSON.stringify(body)});

  it('GET /api/rooms without date omits bookedSlots, and with date omits cancelled bookings', async () => {
    const roomsAll = await server.api('/api/rooms');
    assert.equal(roomsAll.status, 200);
    assert.equal(roomsAll.body.length, 3);
    assert.deepEqual(
      roomsAll.body.map((r) => r.id),
      [1, 2, 3],
    );
    assert.equal('bookedSlots' in roomsAll.body[0], false);

    const date = '2032-03-10';
    assert.equal(
      (await post({roomId: 1, owner: 'Nam', title: 'Lịch sẽ bị hủy', date, startTime: '09:00', endTime: '10:00'})).status,
      201,
    );
    assert.equal(
      (await post({roomId: 1, owner: 'Nam', title: 'Lịch còn lại', date, startTime: '10:30', endTime: '11:30'})).status,
      201,
    );

    const bookings = (await server.api('/api/bookings?owner=Nam')).body;
    const toCancel = bookings.find((b) => b.title === 'Lịch sẽ bị hủy' && b.date === date);
    assert.equal(
      (await server.api(`/api/bookings/${toCancel.id}/cancel`, {method: 'PATCH', body: JSON.stringify({scope: 'single'})}))
        .status,
      200,
    );

    const roomsOnDate = await server.api(`/api/rooms?date=${date}`);
    assert.equal(roomsOnDate.status, 200);
    const room1 = roomsOnDate.body.find((r) => r.id === 1);
    assert.deepEqual(room1.bookedSlots, [{startTime: '10:30', endTime: '11:30'}]);
  });

  it('POST /api/bookings rejects weeks > 12 and returns 409 when all recurring weeks conflict even with skipConflicts', async () => {
    const tooManyWeeks = await post({
      roomId: 1,
      owner: 'Nam',
      title: 'Lặp quá 12 tuần',
      date: '2032-04-01',
      startTime: '09:00',
      endTime: '10:00',
      repeatWeekly: true,
      weeks: 13,
    });
    assert.equal(tooManyWeeks.status, 400);
    assert.equal(tooManyWeeks.body.error, 'Số tuần lặp phải là số nguyên từ 2 đến 12');

    // Fill both candidate weeks first
    assert.equal(
      (await post({roomId: 2, owner: 'Hà', title: 'Chặn 1', date: '2032-04-05', startTime: '14:00', endTime: '15:00'})).status,
      201,
    );
    assert.equal(
      (await post({roomId: 2, owner: 'Hà', title: 'Chặn 2', date: '2032-04-12', startTime: '14:00', endTime: '15:00'})).status,
      201,
    );

    const allConflict = await post({
      roomId: 2,
      owner: 'Nam',
      title: 'Chuỗi bị chặn hết',
      date: '2032-04-05',
      startTime: '14:00',
      endTime: '15:00',
      repeatWeekly: true,
      weeks: 2,
      skipConflicts: true,
    });
    assert.equal(allConflict.status, 409);
    assert.equal(allConflict.body.error, 'Tất cả các tuần được chọn đều đã có lịch đặt');
  });

  it('supports POST cancel method and PATCH cancel with an empty body', async () => {
    assert.equal(
      (await post({roomId: 3, owner: 'Nam', title: 'Hủy bằng POST', date: '2032-05-01', startTime: '09:00', endTime: '10:00'})).status,
      201,
    );
    assert.equal(
      (await post({roomId: 3, owner: 'Nam', title: 'Hủy body rỗng', date: '2032-05-02', startTime: '09:00', endTime: '10:00'})).status,
      201,
    );

    const list = (await server.api('/api/bookings?owner=Nam')).body;
    const first = list.find((b) => b.title === 'Hủy bằng POST');
    const second = list.find((b) => b.title === 'Hủy body rỗng');

    const resPost = await server.api(`/api/bookings/${first.id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({scope: 'single'}),
    });
    assert.equal(resPost.status, 200);
    assert.equal(resPost.body.status, 'cancelled');
    assert.deepEqual(resPost.body.cancelledIds, [first.id]);

    const resEmpty = await server.api(`/api/bookings/${second.id}/cancel`, {
      method: 'PATCH',
      body: '',
    });
    assert.equal(resEmpty.status, 200);
    assert.equal(resEmpty.body.status, 'cancelled');
    assert.deepEqual(resEmpty.body.cancelledIds, [second.id]);
  });

  it('cancelling an already-cancelled future booking returns 200 with empty cancelledIds', async () => {
    assert.equal(
      (await post({roomId: 1, owner: 'Nam', title: 'Hủy hai lần', date: '2032-06-01', startTime: '13:00', endTime: '14:00'})).status,
      201,
    );
    const target = (await server.api('/api/bookings?owner=Nam')).body.find((b) => b.title === 'Hủy hai lần');

    const first = await server.api(`/api/bookings/${target.id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope: 'single'}),
    });
    assert.equal(first.status, 200);
    assert.deepEqual(first.body.cancelledIds, [target.id]);

    const second = await server.api(`/api/bookings/${target.id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope: 'single'}),
    });
    assert.equal(second.status, 200);
    assert.equal(second.body.status, 'cancelled');
    assert.deepEqual(second.body.cancelledIds, []);
  });

  it('cancelling following occurrences when all booked occurrences have already passed returns 409', async () => {
    const series = await post({
      roomId: 3,
      owner: 'Nam',
      title: 'Chuỗi hoàn toàn quá khứ',
      date: '2020-01-01',
      startTime: '09:00',
      endTime: '10:00',
      repeatWeekly: true,
      weeks: 2,
    });
    assert.equal(series.status, 201);

    const occurrences = (await server.api('/api/bookings?owner=Nam')).body.filter(
      (b) => b.seriesId === series.body.seriesId,
    );
    assert.equal(occurrences.length, 2);

    const res = await server.api(`/api/bookings/${occurrences[0].id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope: 'following'}),
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'Không thể hủy lịch đã bắt đầu hoặc đã qua');
  });

  it('reschedule returns 400 on malformed JSON and unknown /api route returns 404', async () => {
    const badReschedule = await server.api('/api/bookings/1/reschedule', {
      method: 'PATCH',
      body: '{bad',
    });
    assert.equal(badReschedule.status, 400);
    assert.equal(badReschedule.body.error, 'Dữ liệu không hợp lệ');
    assert.equal((await server.api('/api/health')).status, 200);

    const notFound = await server.api('/api/not-found');
    assert.equal(notFound.status, 404);
    assert.equal(notFound.body.error, 'Không tìm thấy');
  });
});
