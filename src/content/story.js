// Chuyện thật lấy từ lời kể của Nhơn trong nhons_journey_mvp (04/11/2026), đối chiếu từng câu ở docs/doi-chieu-truyen.md.
// Chuỗi nào còn dấu mẫu ở đầu là chưa có thông tin thật, deploy sẽ từ chối tới khi điền xong.
// Không dùng {ten} trong file này: gọi thầy hay ba bằng tên trống không là vô lễ.
// photo: null thì trang sổ hiện đồ vật pixel, xem DESIGN.md mục Ảnh dán.
// dan: câu chỉ đường, game đọc nối sau lines hoặc bridge, trang Đọc câu chuyện không in.

export const site = {
  owner: {
    name: 'Nhơn',
    school: 'Đại học Công nghiệp TP. Hồ Chí Minh (IUH)',
    major: 'Khoa học dữ liệu',
    degree: 'Kỹ sư Khoa học dữ liệu',
    faculty: 'Khoa Công nghệ thông tin',
  },
  ceremony: {
    isoDate: '2026-11-25',
    dateText: 'Thứ Tư, 25 tháng 11 năm 2026',
    time: '8h30 sáng',
    place: 'Hội trường E4, Trường Đại học Công nghiệp TP.HCM',
    address: '12 Nguyễn Văn Bảo, phường Hạnh Thông, TP. Hồ Chí Minh',
    mapUrl: 'https://maps.app.goo.gl/6DHLRXXmnTZYY4YQ6',
    congratulation: 'Chúc mừng {name}, tân kỹ sư Khoa học dữ liệu, Khoa Công nghệ thông tin, Trường Đại học Công nghiệp Thành phố Hồ Chí Minh, khóa tốt nghiệp năm hai nghìn không trăm hai mươi sáu! Xin dành một tràng pháo tay thật lớn!',
    // Bản thu do Nhơn cung cấp, phát cùng đoạn đi lên sân khấu và trao bằng.
    // Thử .m4a trước (247 KB), hỏng codec thì tự rơi về .wav gốc (1,9 MB). Hai bản cùng dài 19,91 giây.
    voiceSrc: ['/audio/chuc-mung-tot-nghiep.m4a', '/audio/chuc-mung-tot-nghiep.wav'],
    voiceDuration: 19.91,
    voiceAwardAt: 15.9,
  },
  intro: {
    title: 'Hành trình đi tìm lại ký ức 4 năm đại học',
    // Dòng đầu vừa là câu trên bìa sổ vừa là câu mở game, gọi lại ở đoạn cuối ending.letter.body.
    lines: [
      'Bốn năm trước, ba đưa {minh} tới cổng trường này. Giờ {minh} sắp tốt nghiệp rồi.',
      // Mảnh giấy ở màn đầu đã kể chuyện gió thổi bay sổ, ở đây chỉ còn lời mời, khỏi kể lại lần hai.
      'Mời {ban} nhảy vào sổ với {minh}, đi lại một vòng bốn năm, nhặt từng trang về nha.',
    ],
    // Mảnh giấy viết tay trên màn đầu bản 3D, mở bằng "Gửi <tên>," và ký tên chủ sổ.
    // \n tách hai đoạn trên mảnh giấy
    note: 'Sắp tốt nghiệp rồi, {minh} lấy cuốn sổ ghi bốn năm đại học ra đọc lại, ai dè gió thổi bay mất 14 trang, rơi khắp sân trường.\n{Ban} vô sổ nhặt lại với {minh} nha. Trang cuối, {minh} có kẹp một thứ để dành riêng cho {ban}.',
    dan: [
      '{Ban} bấm vào đâu thì {minh} đi tới đó. {Ban} bấm vào người nào thì {minh} sang hỏi đường người đó.',
      'Nhặt được trang nào, {minh} kể {ban} nghe trang đó. Trang đầu tiên rớt ở sân cờ, đi thẳng lên là thấy.',
    ],
  },
}

export const zones = [
  {
    id: 'nam-1',
    year: 1,
    title: 'Năm nhất',
    subtitle: 'Lên Sài Gòn',
    intro: 'Năm nhất bắt đầu từ một căn phòng ở quê, và chuyến xe đầu tiên lên Sài Gòn với ba.', // không lộ giá xe ôm, trang 2 cho đoán
    bridge: 'Hồi học online, {minh} quen một nhóm bạn nhờ chung mã lớp. Tới hôm gặp mặt, {minh} lại không tìm ra ai.',
    dan: ['Trang sau bay lên quán nước, phía trên bên trái kia.'],
    memories: [
      {
        id: 'trang-1',
        spot: 'n1-san-co',
        item: 'item-anh',
        title: 'Tạm biệt căn phòng cũ',
        text: 'Ngày biết tin đậu đại học, {minh} vừa vui vừa buồn. Vui vì cuối cùng cũng đậu, buồn vì sắp phải xa nhà, xa luôn căn phòng nhỏ đã gắn bó với {minh} bao nhiêu năm. Trước khi đi, {minh} chụp lại một tấm ảnh căn phòng, coi như lời chào tạm biệt.',
        photo: 'trang-1.webp',
        // Lời Nhơn nói với căn phòng, viết thẳng "mình" để không đổi theo người đọc.
        caption: '“Tạm biệt nha. Đợi ngày nghỉ, mình lại về.”',
      },
      {
        id: 'trang-2',
        spot: 'n1-bang-tin',
        item: 'item-ve-xe',
        title: 'Học phí cuộc đời', // không ghi giá ở tiêu đề: thẻ mở chuyện cho khách đoán giá xe ôm
        text: 'Ngày đầu lên Sài Gòn với ba, cái gì cũng lạ: xe cộ đông nghịt, trời nóng tới choáng ngợp. Hai cha con đón xe ôm tới nhà chị họ để mượn xe. Tới nơi, bác tài báo giá: 100 nghìn. Hai cha con điếng người, mà lỡ đi rồi, đành ngậm ngùi móc tiền ra trả.',
        photo: 'trang-2.webp',
        caption: 'Bài học đầu tiên: hỏi giá trước khi lên xe! =)))',
      },
      {
        id: 'trang-3',
        spot: 'n1-ghe-da',
        item: 'item-the-sv',
        title: 'Ngày nhập học',
        text: 'Hai cha con ăn sáng, chuẩn bị đủ giấy tờ rồi vào trường làm thủ tục nhập học. Lần đầu bước vô trường đại học, {minh} thấy cái gì cũng mới. Làm thủ tục xong, ba vẫn chưa yên tâm về liền mà còn dẫn {minh} đi xem căn trọ chị hai với chị họ đã tìm giúp.',
        photo: 'trang-3.webp',
        caption: 'Hôm đó bước qua cổng trường, {minh} có ba đi kế bên.',
      },
    ],
    npcs: [
      {
        id: 'n1-bao-ve',
        spot: 'n1-bao-ve',
        sprite: 'npc-bao-ve',
        name: 'Chú bảo vệ',
        lines: [],
        dan: [
          'Sổ của con hả? Sáng nay gió lớn, giấy bay khắp sân trường.',
          'Có một trang rơi ở sân cờ. Cứ đi thẳng là thấy.',
        ],
      },
      {
        id: 'n1-ban',
        spot: 'n1-ban',
        sprite: 'npc-ban-nu',
        name: 'Bạn cùng khóa',
        lines: [],
        dan: [
          'Tìm sổ hả? Có trang dính trên bảng tin, người ta tưởng thông báo mới.',
          'Nhặt xong qua ghế đá bên kia cột cờ, rồi lên quán nước phía trên bên trái nha.',
        ],
      },
    ],
  },
  {
    id: 'nam-2',
    year: 2,
    title: 'Năm hai',
    subtitle: 'Có bạn',
    intro: 'Ở Sài Gòn, {minh} có thêm bạn học chung, bạn ở chung trọ, và cả một chuyến đi biển nhớ đời.',
    bridge: 'Rồi {minh} bắt đầu cùng mấy đứa bạn đi thi AI. Mà đi thi thì đâu phải lần nào cũng suôn sẻ.',
    dan: ['Trang sau bay về phía thư viện, phía trên bên trái.'],
    memories: [
      {
        id: 'trang-4',
        spot: 'n2-quan-tra',
        item: 'item-sach',
        title: 'Mấy bạn ở đâu vậy?',
        // Bạn đại học khác hẳn bạn chung trọ ở trang 5: nhóm này quen nhau qua mã lớp, đến từ nhiều
        // miền, học chung một lớp đại trà gần trăm người. Bạn chung trọ thì chỉ có hai đứa cùng quê.
        text: 'Lớp đại trà của {minh} gần trăm đứa, bạn từ Bắc ra Nam, mỗi người một thế mạnh riêng. Hồi còn học online, {minh} quen được một nhóm nhờ chung mã lớp, nói chuyện qua màn hình hoài mà chưa gặp mặt lần nào. Tới hôm hẹn gặp ở tòa H, {minh} tới nơi loay hoay một hồi mà không nhận ra ai. Đành nhắn vô nhóm: “Mấy bạn ở đâu vậy?” Hóa ra mọi người đứng ngay gần đó.',
        photo: 'trang-4.webp',
        caption: 'Hỏi thăm vài câu, cả nhóm kéo nhau vào thư viện học chung.',
      },
      {
        id: 'trang-5',
        spot: 'n2-ky-tuc',
        item: 'item-tra-da',
        title: 'Đại bản doanh Gò Vấp',
        text: 'Suốt bốn năm, {minh} ở chung phòng trọ Gò Vấp với hai đứa bạn cùng quê. Tụi nó học chất lượng cao, {minh} học đại trà, mỗi đứa một ngành, lịch học chẳng ai giống ai. Vậy mà cả ba cùng chung một “hệ”: cơm bụi, hủ tiếu gõ, chơi game, rủ nhau đi xem phim. Căn trọ đó thành đại bản doanh của ba đứa suốt bốn năm.',
        photo: 'trang-5.webp',
        caption: 'Mấy buổi trưa ngồi cười nói, bình thường vậy mà vui.',
      },
      {
        id: 'trang-6',
        spot: 'n2-san-phoi',
        item: 'item-ve-xe',
        title: 'Đêm không tắt đèn',
        text: 'Lần đầu đi Vũng Tàu với nhóm bạn, {minh} chưa có xe nên được bạn chở. Ba đứa đi từ sáng, qua phà, ngắm biển, ăn hàu hải sản. Tối mua snack về phòng, vừa chơi game vừa nói chuyện. Rồi có đứa kể chuyện ma, càng kể càng sợ.',
        photo: 'trang-6.webp',
        caption: 'Thế là cả phòng bật đèn tới sáng! Sáng ra ghé Golden Bakery mua bánh rồi mới về.',
      },
    ],
    npcs: [
      {
        id: 'n2-tra-da',
        spot: 'n2-tra-da',
        sprite: 'npc-tra-da',
        name: 'Cô bán cơm',
        lines: [],
        dan: [
          'Ăn gì con? Hôm nay có cơm sườn với canh chua nè.',
          'Giấy hả? Nó bay qua dãy phòng trọ phía trên bên phải rồi, con qua đó mà tìm.',
        ],
      },
      {
        id: 'n2-ban',
        spot: 'n2-ban',
        sprite: 'npc-ban-nam',
        name: 'Bạn cùng trọ',
        lines: [
          'Tối nay làm vài trận game rồi đi xem phim không ông?',
        ],
        dan: [
          'Còn một trang bay ra sân phơi phía dưới bên phải, nằm ngay cạnh dây phơi đó.',
          'Xong rồi qua thư viện. Đi đọc paper tiếp nha ông.',
        ],
      },
    ],
  },
  {
    id: 'nam-3',
    year: 3,
    title: 'Năm ba',
    subtitle: 'Train đi train lại',
    intro: 'Năm ba, {minh} dành phần lớn thời gian dạy máy tính học từ dữ liệu, dân trong nghề gọi là “train” mô hình.',
    bridge: 'Làm xong khóa luận rồi, giờ chỉ còn chờ ngày {minh} và người bạn làm cùng lên bảo vệ.',
    dan: ['{Ban} tìm lối giữa hai dãy nhà, rồi theo hàng cau lên trên với {minh} nha.'],
    memories: [
      {
        id: 'trang-7',
        spot: 'n3-thu-vien',
        item: 'item-usb',
        title: 'Điểm test thấp',
        text: 'Năm ba, {minh} cùng mấy đứa bạn bắt đầu đi thi AI, từ UIT Data Challenge 2024 tới mấy cuộc thi khác. Đâu phải lần nào cũng suôn sẻ, có những lần điểm của nhóm khá thấp. Vậy là cả nhóm lại ngồi đọc tài liệu, tìm hướng mới, đổi mô hình khác. Rồi cứ thế cải thiện từng chút, từng chút một.',
        photo: 'trang-7.webp',
        caption: 'Điểm thấp thì cả nhóm cùng nhau gỡ lại.',
      },
      {
        id: 'trang-8',
        spot: 'n3-giang-duong',
        item: 'item-sach',
        title: 'Khóa luận học vượt',
        text: 'Cuối năm ba, {minh} học vượt và bắt đầu làm khóa luận cùng một người bạn. Đề tài là hệ thống MLOps cho dữ liệu chuỗi thời gian. Nói nôm na là lo cho mô hình từ lúc huấn luyện tới lúc đưa vào chạy thật, chạy cho ổn định. Khó từ lúc chọn hướng cho tới lúc làm sao cho hệ thống thật sự ổn.',
        photo: 'trang-8.webp',
        caption: 'Train lại. Rồi train lại nữa.',
      },
      {
        id: 'trang-9',
        spot: 'n3-hanh-lang',
        item: 'item-thu',
        title: 'Người chỉ đường lúc khó',
        text: 'Suốt thời gian làm khóa luận, thầy cô luôn nhiệt tình giúp đỡ {minh} và người bạn làm cùng. Đề tài khó, hai đứa lại làm khóa luận lần đầu, nên có thầy cô chỉ dẫn là may mắn lắm. Nhờ vậy mà hệ thống mới hoàn thiện được tới ngày bảo vệ.',
        photo: 'trang-9.webp',
        caption: 'Cảm ơn thầy cô, và cảm ơn người đồng đội của {minh}.',
      },
    ],
    npcs: [
      {
        id: 'n3-thu-thu',
        spot: 'n3-thu-thu',
        sprite: 'npc-thu-thu',
        name: 'Cô thủ thư',
        lines: [],
        dan: ['Có tờ giấy vừa bay ra cửa, qua giảng đường rồi. Đi nhẹ thôi con.'],
      },
      {
        id: 'n3-thay',
        spot: 'n3-thay',
        sprite: 'npc-thay',
        name: 'Giảng viên',
        lines: [],
        dan: [
          'Lại là em hả? Giấy của em bay khắp khoa rồi kìa.',
          'Có trang bay ra hành lang ngay ngoài kia. Nhặt rồi đi theo hàng cau lên trên.',
        ],
      },
    ],
  },
  {
    id: 'nam-4',
    year: 4,
    title: 'Năm tư',
    subtitle: 'Về đích',
    intro: 'Năm tư có ba cửa ải: bảo vệ, phỏng vấn thực tập, “trùm cuối” TOEIC. Rồi còn một chuyện vui bất ngờ.',
    bridge: 'Bảo vệ xong, đi làm rồi, TOEIC cũng qua. Giờ {minh} chỉ còn thay áo cử nhân, rồi mời {ban} vô hội trường.',
    dan: ['Đi thẳng lên là vô hội trường.'],
    memories: [
      {
        id: 'trang-10',
        spot: 'n4-loi-cau',
        item: 'item-bo-hoa',
        title: 'Ngày bảo vệ',
        text: 'Hôm bảo vệ, {minh} với người bạn làm cùng vừa run vừa nôn nao. Bao nhiêu ngày chọn hướng, bao nhiêu lần train đi train lại, giờ dồn hết vào một buổi. Cuối cùng, tụi {minh} bảo vệ thành công.',
        photo: 'trang-10.webp',
        caption: 'Bao nhiêu lần train lại, giờ thấy đáng hết trơn.',
      },
      {
        id: 'trang-11',
        spot: 'n4-phong-do-an',
        item: 'item-the-sv',
        title: 'Từ AI tới thế giới hạ tầng',
        text: 'Bảo vệ xong, {minh} đi phỏng vấn thực tập, lúc đầu hồi hộp lắm. Vậy mà nói chuyện với anh Leader và một bạn trong công ty lại thấy thoải mái bất ngờ. Ở đó, {minh} được tìm hiểu hạ tầng, vận hành, bảo mật server và DevOps.',
        photo: 'trang-11.webp',
        caption: 'Một thế giới mới mở ra: từ AI tới những hệ thống phía sau màn hình.',
      },
      {
        id: 'trang-12',
        spot: 'n4-bac-thang',
        item: 'item-mu-cu-nhan',
        title: 'Trùm cuối TOEIC',
        text: 'Chỉ còn hai tuần nữa là tới hạn xét tốt nghiệp, mà {minh} vẫn còn cửa TOEIC chưa qua. Vậy là vừa đi làm vừa ôn cấp tốc, học ngày học đêm. Thi xong bước ra, {minh} cứ đinh ninh là không đủ điểm.',
        photo: 'trang-12.webp',
        caption: 'Vậy mà trộm vía, vẫn qua!',
      },
      // Hai trang thêm 05/11/2026 theo lời Nhơn: "cuối năm 4 có người yêu", "được ba mẹ, anh chị em hỏi han".
      // Câu chữ là em viết từ đúng hai ý đó, không thêm tên, nơi gặp hay lời ai nói. Anh sửa thẳng ở đây nếu muốn kể thêm.
      {
        id: 'trang-13',
        spot: 'n4-ghe-da',
        item: 'item-thu',
        title: 'Cuối năm tư, có người thương',
        text: 'Năm cuối, ngày thì đi làm, tối thì chạy bài vở cho kịp tốt nghiệp. Vậy mà đúng lúc bận rộn nhất, {minh} lại có người yêu. Chuyện này {minh} xin giữ riêng một chút, gặp nhau rồi kể thêm nha.',
        photo: 'trang-13.webp',
        caption: 'Năm cuối, đâu chỉ có deadline.',
      },
      {
        id: 'trang-14',
        spot: 'n4-san-truoc',
        item: 'item-anh',
        title: 'Cả nhà hỏi han',
        text: 'Bốn năm xa nhà, phía sau {minh} lúc nào cũng có ba mẹ với anh chị em. Cả nhà hay hỏi han chuyện học, chuyện ăn ở, có khi chỉ để biết {minh} vẫn ổn. Nghe vậy thôi mà đi xa cỡ nào cũng thấy nhẹ lòng.',
        photo: 'trang-14.webp',
        caption: 'Đi xa cỡ nào, nhà vẫn là chỗ để {minh} quay về.',
      },
    ],
    npcs: [
      {
        id: 'n4-co-giao',
        spot: 'n4-co-giao',
        sprite: 'npc-co-giao',
        name: 'Giảng viên',
        lines: [
          'Sắp tốt nghiệp rồi hả em? Nhanh ghê.',
        ],
        dan: ['Có tờ giấy bay vô phòng lab bên tay trái, băng qua hàng cau là tới đó em.'],
      },
      {
        id: 'n4-ban',
        spot: 'n4-ban',
        sprite: 'npc-ban-nu', // cùng người ở n1-ban, bốn năm sau
        name: 'Bạn cùng khóa',
        lines: [
          'Mai chụp hình chung nha. Đừng có trốn đó.',
        ],
        dan: ['Có tờ giấy bay lên bậc thang phía trên kìa, nhặt lẹ đi.'],
      },
    ],
  },
]

export const ending = {
  // Hợp đồng chưa có chỗ cho NPC gác cửa. Game tự thay {thieu} trong locked rồi mới gọi fill().
  gate: {
    id: 'gac-cua',
    spot: 'gac-cua',
    sprite: 'npc-gac-cua',
    name: 'Chú gác cửa',
    lines: ['Đủ trang rồi đó. Vô đi con, trong kia đang đợi.'],
    locked: ['Sổ còn thiếu {thieu} trang mới mở cửa được. Quay lại mấy chỗ vừa đi qua mà tìm nha.'],
  },
  // Thư cuối sổ, thay cho ending.hallLines cũ (bốn câu rời nhau đọc như danh sách cảm ơn).
  // Hiện trong thẻ riêng ở src/ui/closing-letter.js, không phải hộp thoại chương, nên mỗi đoạn
  // được dài tới 130 ký tự như một câu trang sổ chứ không bó ở 110 như thoại.
  letter: {
    eyebrow: 'Đã kẹp đủ 14 trang',
    heading: 'Thư cuối sổ',
    greeting: 'Gửi {ban},',
    body: [
      'Vậy là {ban} đã đi cùng {minh} hết mười bốn trang. Cảm ơn {ban} đã chịu khó nhặt lại từng tờ giấy rơi.',
      'Có đoạn {minh} tưởng không trụ nổi: TOEIC sát hạn, bài vở chồng lên ca làm, nhiều đêm thức tới sáng.',
      'Giờ nhìn lại, {minh} mừng vì đã không bỏ ngang, và dần biết bản thân muốn đi về hướng nào.',
      'Mười bốn trang vừa rồi không phải của riêng {minh}: trong đó có ba mẹ, anh chị em, thầy cô và bạn bè.',
      'Ngày tốt nghiệp, {minh} chỉ muốn đứng cạnh ba mẹ chụp một tấm ảnh thật đẹp. Cảm ơn ba mẹ, the best!',
      'Bốn năm trước ba chở {minh} tới cổng trường này. Sáng 25/11 {minh} qua lại cổng đó, mong có {ban} đứng kế bên.',
    ],
    signOff: 'Thương mến,',
  },
  // Ba ô dưới đây đã điền thật. tools/check-content.mjs chặn deploy nếu có chỗ nào mang dấu mẫu —
  // đừng gõ dấu đó vào chú thích, bộ kiểm đếm cả file nên sẽ báo thừa một chỗ không có thật.
  // Để trống chuỗi nào thì chỗ liên hệ đó tự biến mất, không hiện link chết.
  contact: {
    lead: 'Hết cuốn sổ rồi, nhưng đừng mất liên lạc nha. {Ban} tìm {minh} ở mấy chỗ này:',
    portfolio: 'https://kindredlattice.com',
    zalo: '0978176851',
    email: 'votrongnhonwork29324@gmail.com',
  },
  invite: {
    heading: 'Thiệp mời dự lễ tốt nghiệp',
    intro: 'Hẹn {ban} ở IUH trong ngày {minh} tốt nghiệp. Cùng dự lễ, gặp nhau một chút rồi chụp một tấm hình kỷ niệm nhé.',
    // Tối đa 110 ký tự sau fill() ở cả ba cách xưng hô, theo DESIGN.md mục 4 (đo ở màn 320px).
    body: 'Tới ngày {minh} khoác áo tốt nghiệp rồi. {Ban} ghé chung vui nhé, để {minh} được gặp và cảm ơn {ban} trực tiếp.',
    // Ba dòng dưới thay cho ba dòng trên kể từ 0h ngày hôm sau lễ — xem daTotNghiep() cuối file.
    // Giữ nguyên độ dài như bản trước để không vỡ bố cục đã đo.
    headingSau: 'Đã tốt nghiệp · 25/11/2026',
    introSau: 'Lễ xong rồi, {minh} đã nhận bằng. Cảm ơn {ban} đã ghé cuốn sổ này — thiệp và sân trường vẫn ở đây, xem lại lúc nào cũng được.',
    bodySau: '{Minh} tốt nghiệp rồi. Cảm ơn {ban} đã đi cùng bốn năm qua, dù có tới được hôm đó hay không.',
  },
  // Sau lễ thì chỗ trả lời "sẽ tới / bận" hết nghĩa, thay bằng chỗ liên hệ.
  lienHe: {
    heading: 'Muốn nhắn gì cho {minh} không?',
    // Mục đầu là mục chọn sẵn khi mở trang. Thêm bớt tuỳ ý, chuỗi nào cũng được.
    lyDo: [
      'Chỉ muốn chào một tiếng',
      'Xin ảnh hoặc video hôm lễ',
      'Công việc, hợp tác',
      'Hỏi về ngành Khoa học dữ liệu',
      'Việc khác',
    ],
    goiY: 'Vài dòng cho {minh}…',
    nut: 'Gửi cho {minh}',
    xong: 'Đã gửi tới {minh} rồi. Cảm ơn {ban} nhé!',
  },
  feedback: {
    heading: 'Viết vào lưu bút',
    prompt: 'Trang cuối này {minh} để dành cho {ban}. Có kỷ niệm nào giữa {ban} với {minh} mà {minh} chưa kể không? Không thì một lời chúc thôi cũng được, dài ngắn gì {minh} cũng quý.',
  },
}

// Trang tự chuyển sang trạng thái "đã tốt nghiệp" từ 0h ngày hôm sau lễ. KHÔNG gõ cứng một cờ
// true/false: gõ cứng thì phải nhớ vào sửa đúng hôm đó, mà hôm đó Nhơn đang ở hội trường.
//
// Mốc tính theo GIỜ VIỆT NAM (UTC+7) rồi quy ra một thời điểm tuyệt đối, chứ không đọc đồng hồ
// máy khách. Khách mở bằng điện thoại để lệch múi giờ, hoặc Việt kiều xem từ nước ngoài, vẫn
// thấy trạng thái giống hệt nhau — nếu so theo giờ máy thì hai người mở cùng lúc lại thấy hai
// trang khác nhau, và chính Nhơn cũng không biết khách đang thấy cái nào.
export function daTotNghiep(bayGio = Date.now()) {
  const [nam, thang, ngay] = site.ceremony.isoDate.split('-').map(Number)
  if (!nam || !thang || !ngay) return false
  const hetNgayLe = Date.UTC(nam, thang - 1, ngay + 1) - 7 * 3600_000
  return bayGio >= hetNgayLe
}
