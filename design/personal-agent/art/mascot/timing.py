"""Original animation curves for the Murshid headphone rig.

Angles use the pitch/yaw convention from launch/art/mascot.py, and eye offsets
use Companion.tsx's 80-unit viewBox. There is no root translation or scaling.
"""
from dataclasses import astuple, dataclass, replace
from math import sin, pi

FPS = 24


@dataclass(frozen=True)
class Pose:
    yaw: float = 5
    pitch: float = -1
    roll: float = 2
    gaze_x: float = 0
    gaze_y: float = 0
    open: float = 1
    curious: float = 0
    smile: float = 0
    scanning: float = 0
    phase: float = 0


REST = Pose()


def interpolate(a, b, t):
    return Pose(*(round(x+(y-x)*t, 4) for x,y in zip(astuple(a),astuple(b))))


def path(*pairs):
    """Sample smooth turns. Repeated key poses become inexpensive long holds."""
    result = [pairs[0][1]]
    for (start, a), (end, b) in zip(pairs,pairs[1:]):
        for frame in range(start+1, end+1):
            t = (frame-start)/(end-start)
            result.append(interpolate(a,b,t*t*(3-2*t)))
    return result


def takes():
    # 1 · A short blink, an attentive glance, then back to the student.
    blink = replace(REST,open=.135)
    glance = Pose(10,-3,4,1.8,-.6,.97)
    yield 'idle', [], path(
        (0,REST),(36,REST),(38,blink),(41,REST),(76,REST),
        (79,replace(REST,gaze_x=2,gaze_y=-.6)),(85,glance),(93,glance),
        (97,Pose(8,-2,3,.2,0,.9)),(102,REST),(136,REST),
    )[:-1], REST

    # 2 · Eyes lead the head down and across a line, then reset to the margin.
    left = Pose(-5,9,-3,-3,2.5,.81)
    middle = Pose(1,10,-1,0,2.7,.82)
    right = Pose(8,10,2,2.9,2.5,.83)
    enter = path((0,REST),(2,Pose(1,3,1,-1,2,.44)),(6,left))
    read = path(
        (0,left),(6,left),(12,middle),(16,middle),(23,right),(29,right),
        (32,Pose(5,11,1,-1,2.7,.51)),(37,left),
    )
    yield 'reading', enter[1:-1], read[:-1], left

    # 3 · The three Companion scan dots travel as a staggered wave.
    dots = Pose(2,2,-1,scanning=1)
    enter = path((0,REST),(2,Pose(4,0,1,open=.4)),(3,replace(dots,scanning=.42)),(5,dots))
    scan = [replace(dots,phase=i/30,roll=-1+1.4*sin(2*pi*i/30)) for i in range(30)]
    yield 'checking', enter[1:-1], scan, scan[12]

    # 4 · Pause, look up to one side and narrow one eye as an idea forms.
    ponder = Pose(15,-10,-8,1.5,-1.5,.88,.10)
    squint = Pose(16,-11,-10,.3,-1.7,.72,.2)
    enter = path((0,REST),(3,Pose(7,1,-1,.5,0,.16)),(8,ponder))
    think = path(
        (0,ponder),(20,ponder),(26,squint),(42,squint),(48,ponder),(70,ponder),
        (72,replace(ponder,open=.15)),(75,ponder),(85,ponder),
    )
    yield 'thinking', enter[1:-1], think[:-1], ponder

    # 5 · Short, unequal accent beats. The original face has no mouth.
    talk = Pose(2,-3,1,open=1.04)
    enter = path((0,REST),(4,talk))
    speak = path(
        (0,talk),(4,Pose(1,3,2,open=.91)),(8,Pose(-2,-4,-3,open=1.12)),
        (13,Pose(-4,1,-4,open=.96)),(18,Pose(-2,-1,-2,open=1.02)),
        (21,Pose(1,5,1,open=.89)),(27,Pose(4,-5,3,open=1.07)),
        (32,talk),(40,talk),
    )
    yield 'speaking',enter[1:-1],speak[:-1],speak[8]

    # 6 · One nod, anticipate, dip, recover, settle. No looping celebration.
    joy = Pose(4,-2,5,smile=1)
    nod = path(
        (0,REST),(3,Pose(3,-5,-2,open=.48)),(4,Pose(3,-3,-2,smile=.28)),
        (8,Pose(0,16,2,smile=1)),(13,Pose(5,-8,7,smile=1)),
        (17,Pose(4,0,4,smile=1)),(21,joy),
    )
    yield 'saved', nod[1:-1], [joy], joy

    # 7 · The tilted head and asymmetric LEDs recall the launch wait shot.
    listen = Pose(-8,-4,-13,-.3,-.4,1,.18)
    enter = path((0,REST),(3,Pose(1,0,-1,open=.6)),(8,replace(listen,roll=-15)),(11,listen))
    ask = path(
        (0,listen),(45,listen),(47,replace(listen,open=.14)),(50,listen),
        (79,listen),(84,replace(listen,roll=-10,curious=.09)),
        (92,replace(listen,roll=-10,curious=.09)),(97,listen),(130,listen),
    )
    yield 'question',enter[1:-1],ask[:-1],listen

    # 8 · The quiet pose gently lowers its gaze and takes a long blink.
    quiet = Pose(-2,6,7,0,1,.56)
    closed = replace(quiet,pitch=8,roll=8,open=.14)
    enter = path((0,REST),(9,quiet))
    rest = path((0,quiet),(54,quiet),(61,closed),(81,closed),(88,quiet),(125,quiet))
    yield 'resting',enter[1:-1],rest[:-1],quiet


def cues():
    """Deduplicate holds and precompute short, interruptible returns to neutral."""
    frames = {}
    clips = {}

    def index(pose):
        return frames.setdefault(pose,len(frames))

    for name, entry, loop, poster in takes():
        clips[name] = dict(entry=list(map(index,entry)),loop=list(map(index,loop)),
                           poster=index(poster))

    def vector(p):
        weights = 1,1.1,1.3,1.6,1.6,7,4,8,8,0
        return tuple((a-b)*w for a,b,w in zip(astuple(p),astuple(REST),weights))

    vectors = list(map(vector,frames))
    power = [sum(a*a for a in v) for v in vectors]
    release = []
    for pose, source, start in zip(frames,vectors,power):
        # A state can change in any frame. Choose the closest already rendered
        # waypoints back to rest without introducing a smile or scan out of turn.
        trail = []
        last = start
        for scale in (.68,.36,.13,0):
            if last < 3:
                break
            target = [v*scale for v in source]
            options = (i for i,p in enumerate(frames)
                       if power[i] < last and p.smile <= pose.smile and p.scanning <= pose.scanning)
            i = min(options,key=lambda k: sum((a-b)**2 for a,b in zip(vectors[k],target)))
            trail.append(i)
            last = power[i]
        release.append(trail)
    return list(frames), dict(fps=FPS, clips=clips, release=release)
