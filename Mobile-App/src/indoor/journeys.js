// Quy trình theo từng loại địa điểm. Mỗi bước có find() để chọn nơi làm bước đó
// trong toà nhà đang xem; fallback() dùng khi không có nơi khớp đúng.
const has = (re) => (p) => re.test(p.name);

export const JOURNEYS = {
  airport: [
    {
      key: 'depart',
      title: 'Đi máy bay',
      ask: {
        text: 'Bạn có hành lý ký gửi không?',
        options: [
          ['bag', 'Có hành lý ký gửi'],
          ['online', 'Chỉ xách tay, đã check-in trực tuyến'],
        ],
      },
      steps: [
        {
          key: 'checkin',
          when: (a) => a !== 'online',
          name: 'Làm thủ tục, ký gửi hành lý',
          mins: 15,
          note: 'Mang CCCD hoặc hộ chiếu. Hành lý ký gửi tối đa theo hạng vé của bạn.',
          find: (p) => p.type === 'checkin' || /thủ tục/i.test(p.name),
        },
        {
          key: 'security',
          name: 'Kiểm tra an ninh',
          mins: 10,
          note: 'Chuẩn bị CCCD và thẻ lên máy bay. Bỏ chất lỏng trên 100 ml, để laptop và điện thoại ra khay riêng.',
          find: (p) => p.type === 'security' || p.name === 'Soi chiếu an ninh',
        },
        {
          key: 'gate',
          name: 'Ra cửa máy bay',
          mins: 5,
          note: 'Có mặt ở cửa trước giờ lên tàu 30 phút. Cửa có thể đổi, xem lại trên màn hình thông tin.',
          find: (p) => p.cat === 'gate' && /^Cửa 0?8$/.test(p.name),
          fallback: (p) => p.cat === 'gate',
        },
      ],
    },
    {
      key: 'arrive',
      title: 'Vừa hạ cánh',
      ask: {
        text: 'Bạn có hành lý ký gửi không?',
        options: [
          ['bag', 'Có hành lý ký gửi'],
          ['none', 'Chỉ có xách tay'],
        ],
      },
      steps: [
        {
          key: 'baggage',
          when: (a) => a !== 'none',
          name: 'Nhận hành lý ký gửi',
          mins: 20,
          note: 'Xem số băng chuyền theo chuyến bay trên màn hình. Mất hành lý thì báo ở quầy Hành lý thất lạc.',
          find: (p) => p.type === 'baggage' && /nhận hành lý/i.test(p.name),
          fallback: (p) => p.type === 'baggage',
        },
        {
          key: 'exit',
          name: 'Ra cửa, đón xe',
          mins: 5,
          note: 'Taxi và xe công nghệ đón ở làn riêng ngoài sảnh. Giữ thẻ hành lý đến khi ra khỏi cửa.',
          find: has(/điểm đón taxi/i),
          fallback: has(/^lối ra/i),
        },
      ],
    },
  ],
  hospital: [
    {
      key: 'visit',
      title: 'Khám bệnh',
      ask: {
        text: 'Bạn đã đặt lịch khám trước chưa?',
        options: [
          ['walkin', 'Chưa, tôi tới khám trực tiếp'],
          ['booked', 'Rồi, tôi đã có số thứ tự'],
        ],
      },
      steps: [
        {
          key: 'reception',
          when: (a) => a !== 'booked',
          name: 'Lấy số, đăng ký khám',
          mins: 10,
          note: 'Mang CCCD và thẻ bảo hiểm y tế. Nói triệu chứng để được chọn đúng chuyên khoa.',
          find: (p) => p.type === 'reception',
        },
        {
          key: 'payment',
          name: 'Đóng phí khám',
          mins: 5,
          note: 'Có bảo hiểm y tế thì chỉ đóng phần chênh lệch. Giữ phiếu thu để vào phòng khám.',
          find: (p) => p.type === 'payment',
        },
        {
          key: 'clinic',
          name: 'Vào phòng khám',
          mins: 20,
          note: 'Chờ gọi số trên bảng điện tử trước cửa phòng. Bác sĩ có thể cho đi xét nghiệm rồi quay lại.',
          find: has(/^Nội tổng quát$/),
          fallback: (p) => p.type === 'clinic',
        },
        {
          key: 'testing',
          name: 'Làm xét nghiệm',
          mins: 15,
          note: 'Xét nghiệm máu thường cần nhịn ăn. Có kết quả thì mang về phòng khám cho bác sĩ xem.',
          find: (p) => p.type === 'testing',
        },
        {
          key: 'pharmacy',
          name: 'Nhận thuốc',
          mins: 10,
          note: 'Đưa đơn thuốc ở quầy. Hỏi lại cách uống nếu chưa rõ trước khi về.',
          find: (p) => p.type === 'pharmacy',
        },
      ],
    },
    {
      key: 'recheck',
      title: 'Tái khám, lấy thuốc',
      steps: [
        {
          key: 'reception',
          name: 'Báo tái khám ở quầy tiếp nhận',
          mins: 5,
          note: 'Đưa sổ khám và giấy hẹn tái khám. Quầy sẽ xếp số vào đúng phòng lần trước.',
          find: (p) => p.type === 'reception',
        },
        {
          key: 'clinic',
          name: 'Vào phòng khám',
          mins: 15,
          note: 'Mang theo kết quả xét nghiệm và đơn thuốc cũ để bác sĩ so sánh.',
          find: has(/^Nội tổng quát$/),
          fallback: (p) => p.type === 'clinic',
        },
        {
          key: 'pharmacy',
          name: 'Nhận thuốc',
          mins: 10,
          note: 'Đưa đơn thuốc mới ở quầy. Hỏi lại cách uống nếu liều có thay đổi.',
          find: (p) => p.type === 'pharmacy',
        },
      ],
    },
  ],
  school: [
    {
      key: 'firstday',
      title: 'Buổi học đầu tiên',
      ask: {
        text: 'Bạn đã có thẻ sinh viên chưa?',
        options: [
          ['card', 'Đã có thẻ sinh viên'],
          ['none', 'Chưa có, mới có giấy báo nhập học'],
        ],
      },
      steps: [
        {
          key: 'entrance',
          name: 'Vào sảnh chính',
          mins: 2,
          note: 'Quẹt thẻ sinh viên ở cổng. Chưa có thẻ thì đưa giấy báo nhập học cho bảo vệ.',
          find: (p) => p.type === 'entrance',
        },
        {
          key: 'office',
          name: 'Ghé văn phòng khoa',
          mins: 10,
          note: 'Nhận thời khoá biểu và hỏi lớp sinh hoạt. Văn phòng mở giờ hành chính.',
          find: (p) => p.type === 'office' && p.level === 1,
          fallback: (p) => p.type === 'office',
        },
        {
          key: 'library',
          when: (a) => a !== 'none',
          name: 'Làm thẻ thư viện',
          mins: 10,
          note: 'Mang thẻ sinh viên. Thẻ thư viện dùng để mượn sách và đặt chỗ ngồi tự học.',
          find: (p) => p.type === 'library',
        },
        {
          key: 'classroom',
          name: 'Tới phòng học',
          mins: 3,
          note: 'Phòng E2.xx ở tầng 2, đi cầu thang A hoặc thang máy cạnh sảnh.',
          find: has(/^E2\.01$/),
          fallback: (p) => p.type === 'classroom',
        },
      ],
    },
  ],
};

export const journeysOf = (siteKey) => JOURNEYS[siteKey] || [];
// Các bước còn lại sau câu trả lời đầu (bước có when chỉ hiện khi khớp câu trả lời).
export const stepsFor = (journey, answer) => journey.steps.filter((s) => !s.when || s.when(answer));
// Những nơi làm được một bước, nơi khớp đúng đứng trước.
export function placesFor(step, pool) {
  const exact = pool.filter(step.find);
  const list = exact.length ? exact : step.fallback ? pool.filter(step.fallback) : [];
  return [...new Set(list)].slice(0, 8);
}
export const stepId = (journey, step) => journey.key + '.' + step.key;
// Nơi khách đã chọn cho bước này, chưa chọn thì lấy nơi đầu tiên.
export function placeOf(step, pool, journey, picks) {
  const list = placesFor(step, pool);
  return list.find((p) => p.uid === picks?.[stepId(journey, step)]) || list[0];
}
export const minutesOf = (journey, answer) => stepsFor(journey, answer).reduce((a, s) => a + s.mins, 0);
export const doneCount = (journey, done, answer) =>
  stepsFor(journey, answer).filter((s) => done.includes(stepId(journey, s))).length;
