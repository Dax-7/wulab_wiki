import { memberProfile, publicMember } from './lab-member';

describe('member public fields', () => {
  const teacher = {
    pageId: 'one',
    name: 'Teacher A',
    role: 'Professor',
    research: 'Edge AI',
    intro: 'Private notes',
    avatarId: 'private-id',
    candidate: true,
  };

  it('only exports selected fields for the chosen person', () => {
    const group = [
      memberProfile({ ...teacher, selected: ['name', 'research'] }),
      memberProfile({
        ...teacher,
        name: 'Teacher B',
        selected: ['name', 'avatar'],
      }),
    ];
    const result = publicMember(
      group[0],
      'one',
      'Teachers',
      'Private body',
      'Private image',
    );
    expect(result).toEqual({
      id: 'one',
      group: 'Teachers',
      title: 'Teacher A',
      research: 'Edge AI',
      body: '',
    });
  });

  it('requires an explicit name and rejects missing selected images', () => {
    expect(() => memberProfile({ ...teacher, selected: ['intro'] })).toThrow();
    const profile = memberProfile({
      ...teacher,
      selected: ['name', 'avatar', 'body'],
    });
    expect(() => publicMember(profile, 'one', 'Teachers', 'Text')).toThrow();
    expect(publicMember(profile, 'one', 'Teachers', 'Text', 'Image')).toEqual({
      id: 'one',
      group: 'Teachers',
      title: 'Teacher A',
      body: 'Text',
      avatar: 'Image',
    });
  });

  it('clears the public selection when a candidate is withdrawn', () => {
    const profile = memberProfile({
      ...teacher,
      candidate: false,
      selected: ['name', 'body'],
    });
    expect(profile.selected).toEqual([]);
    expect(() => publicMember(profile, 'one', 'Teachers', 'Text')).toThrow();
  });
});
