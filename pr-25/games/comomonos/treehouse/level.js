/* The level behind the picture. art/level.json comes from world.py, which draws both. The world is a loop in both
   directions: after its right end comes its left end, and below its bottom comes its top. A place keeps counting
   (x = 3280 is x = 80), and only this file brings it back. */
const WALL = 1, FLOOR = 2;

/* A cell is one pixel of the world. A floor carries you from above and lets you through from below. */
export function createLevel(data) {
  const {width, height, ladders, springs, waters, light} = data;
  const cells = new Uint8Array(width * height);
  for (const [runs, kind] of [[data.wall,WALL],[data.floor,FLOOR]]) {
    let x = 0;
    for (const [columns, ...edges] of runs) {
      for (let end = x + columns; x < end; x++) {
        for (let i=0; i<edges.length; i+=2) for (let y=edges[i]; y<edges[i+1]; y++) cells[y*width+x] = kind;
      }
    }
  }
  const loop = (value, size) => ((value % size) + size) % size;
  const home = x => loop(x,width), homeY = y => loop(y,height);
  const at = (x, y) => cells[homeY(y)*width+home(x)];
  /* The short way from one place to another, around the loop: negative is to the left, or up. */
  const away = (from, to) => home(to-from+width/2)-width/2;
  const awayY = (from, to) => homeY(to-from+height/2)-height/2;
  /* The height of a body on a ladder, which can go over the end of the loop */
  const along = (ladder, y) => ladder.top-60+homeY(y-ladder.top+60);
  return {
    ...data, home, homeY, away, awayY, along,
    wall: (x, y) => at(x,y) === WALL,
    holds: (x, y) => at(x,y) !== 0,
    /* The nearest place to stand at or below a point, or null */
    below(x, y, reach = height) {
      x = Math.floor(x);
      for (let row=Math.floor(y); row<y+reach; row++) {
        if (at(x,row) && !at(x,row-1)) return row;
      }
      return null;
    },
    ladderAt: (x, y, down) => ladders.findIndex(ladder => Math.abs(away(x,ladder.x)) <= 9 &&
      (down ? Math.abs(awayY(ladder.top,y)) <= 3 : along(ladder,y) > ladder.top+1 && along(ladder,y) <= ladder.bottom+12)),
    springAt: (x, y) => springs.findIndex(spring => y === spring.y && Math.abs(away(x,spring.x)) <= spring.half),
    /* How far a place is along a line, in the direction of the line */
    onLine: (line, x) => line.x1 > line.x0 ? home(x-line.x0+40)-40 : home(line.x0-x+40)-40,
    /* The surface of the water at a place, or null. Below the bottom of the lake is the sky again. */
    water(x, y) {
      const place = home(x), found = waters.find(([x0,x1,top,bottom]) => place >= x0 && place < x1 && homeY(y) < bottom && homeY(y) > top-60);
      return found ? found[2] : null;
    },
    /* The courier can take a banana from here. */
    takes: (body, {x, y}) => Math.abs(away(x,body.x)) < 13 && awayY(y,body.y) > -6 && awayY(y,body.y) < 27,
    /* Things are lighter around the moon. */
    pull: (x, y) => Math.hypot(away(x,light[0]),awayY(y,light[1])) < light[2] ? .42 : 1
  };
}
